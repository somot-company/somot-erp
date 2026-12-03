# Staging Firebase read-only sync — 3 December 2026

Owner approved manual Firebase sync on staging. No automatic import or scheduled sync is enabled.

## Isolation
Dedicated identity `somot-staging-sales-reader@somotwebapp.iam.gserviceaccount.com`, assigned only `roles/datastore.viewer` in project `somotwebapp`. A separate service-account key lives outside Git at `/etc/somot/staging-firebase.json`, root:staging group0640. Production credentials/configuration are not copied or changed.

Adapter prefers server Application Default Credentials when GOOGLE_APPLICATION_CREDENTIALS is explicitly set, scoped to datastore and rejecting another project. Configured ADC failure does not fall back to a personal login. Existing local gcloud fallback remains when that environment variable is absent. google-auth pinned2.63.2 in application extras.

Staging Odoo remains blocked from direct external connections. Loopback-only proxy127.0.0.1:8182 accepts HTTPS CONNECT only for oauth2.googleapis.com:443 and firestore.googleapis.com:443, with end-to-end TLS. nftables allows staging UID access only to this additional loopback port; original deny rule, production-network/email restrictions and egress service remain. Proxy runs as a separate unprivileged OS user, handles at most16tunnels and never logs tunnel contents/tokens.

No cron enabled. User flow: So Mot Revenue -> Sync / Preview Sales -> select root company/branch and short date range -> Preview -> review -> import draft only after review. Preview creates staging review records when the user invokes it; importing creates staging revenue records only. Adapter queries daily_sales and does not send Firebase mutations. Limit32days/5000sources applies.

## Validation
Unit tests cover allowed/denied proxy hosts/ports, ADC token refresh, wrong-project rejection, no fallback on broken server credentials and unchanged local CLI behavior. Source checks passed. Live connectivity, negative egress and database-count results to be appended after deployment.

Credential revoke/rotation uses the dedicated service-account key; do not put it into source, browser fields, logs or chat. To disable staging access, remove its systemd Firebase drop-in and loopback firewall exception and stop the dedicated proxy; production stays untouched.

References: https://docs.cloud.google.com/iam/docs/roles-permissions/firestore and https://docs.cloud.google.com/docs/authentication/application-default-credentials .
