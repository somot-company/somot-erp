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

## Deployment and live verification
- PR73 -> develop and PR74 -> staging merged with passing isolated checks. Deployed staging SHA `681846685c4cf76a581972d16f5263ee005b32d0`; bundle SHA256 `6590a0ccf980cbfeb48b2f24a6d040c7760766a2ef7cab870177a6a1935ccd57` matched on host.
- Dedicated Google-only proxy installed as `somot-staging-google-proxy.service`, unprivileged `somot-staging-proxy` user; loopback8182. Staging nftables retains deny default for its UID, with only8182 added to existing permitted loopback ports. Original firewall config retained in root-private `/srv/somot/migrations/20261203-staging-firebase-preconfig`.
- `/etc/systemd/system/somot-staging.service.d/firebase.conf` sets ADC path/HTTP(S)_PROXY/NO_PROXY; live Odoo process environment verified. Credential permissions640 root:somot-staging. Installed google-auth2.63.2 in staging venv; pip check passed. Production credentials/runtime and local UAT untouched.
- Read-only adapter test as staging OS user fetched3daily_sales sources for Pioneer Center on2Dec2026. No Firestore write API called.
- Actual Odoo Sync/Preview wizard as existing accounting admin successfully produced3preview sources, no imported revenue days/accounting entries. Entire diagnostic transaction rolled back, leaving reviews0/revenue days0/account moves0; cron0.
- Negative checks: CONNECT to production website and example.com rejected by proxy; direct staging Internet socket rejected by firewall. No error-priority proxy journal entries. Staging/proxy/egress/production services active; staging HTTPS200.
- No automatic sync/import enabled. Owner can now use Sync / Preview Sales manually, select the correct legal root company/branch/date, review and import draft explicitly. Server source/configuration is ready; owner business data acceptance remains separate.
