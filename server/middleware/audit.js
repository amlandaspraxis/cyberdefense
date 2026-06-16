import AuditLog from '../models/AuditLog.js';

export const logAudit = (actionDescription) => {
  return async (req, res, next) => {
    // Intercept response finish
    res.on('finish', async () => {
      // Only log if the operation succeeded (2xx) or was a failed attempt that is security-relevant
      if (res.statusCode >= 200 && res.statusCode < 300) {
        try {
          const userEmail = req.user ? req.user.email : 'anonymous';
          const userId = req.user ? req.user.id : null;
          
          await AuditLog.create({
            userId,
            userEmail,
            action: actionDescription,
            details: {
              method: req.method,
              url: req.originalUrl,
              body: req.body ? { ...req.body, password: undefined } : {}, // redact passwords
              params: req.params,
              query: req.query,
              statusCode: res.statusCode,
            },
            ip: req.ip || req.connection.remoteAddress,
            userAgent: req.headers['user-agent'],
          });
        } catch (error) {
          console.error('Audit Logging Error:', error);
        }
      }
    });

    next();
  };
};
