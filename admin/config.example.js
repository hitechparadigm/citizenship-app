// Copy to config.js and fill from cdk-outputs.json (scripts/deploy-admin.sh does this automatically).
window.ADMIN_CONFIG = {
  apiUrl: "https://xxxx.execute-api.ca-central-1.amazonaws.com",
  authDomain: "https://citizenship-123456789012.auth.ca-central-1.amazoncognito.com",
  clientId: "admin-client-id-from-outputs",
};
