# Staging mobile access and performance — 24 November 2026

Owner reported repeated HTTPS credential prompts and slow loading on a phone, and requested hiding the red banner. Runtime changes are staging only; desktop visual layout remains unchanged.

## Access
Removed Nginx BasicAuth from both main and websocket locations. Native Odoo session/password authentication remains required for private data. This intentionally removes the extra HTTP credential layer, not TLS or application authentication. Existing BasicAuth password file is retained privately for rollback but not used. HTTPS certificates, database-manager blocking, secure session-cookie flags and the staging egress guard remain. Unauthenticated login and /odoo now reach the native login without WWW-Authenticate; an invalid websocket handshake returns400 without a BasicAuth challenge. Native credentials were not reset.

## Loading
Staging previously compressed HTML only. Enabled text/CSS/JS/JSON/SVG gzip at level5 and HTTP/2 on the staging server block. Content-hashed asset caching is still managed by Odoo; private API responses were not given public cache rules. Main minified JS payload measured from the owner's WSL host: 6,914,413 original bytes versus 1,509,627 transferred gzip bytes (~78% smaller); two warm transfers took1.36/1.69 seconds. Login measured1.09seconds and /odoo0.87seconds from that host. VPS self-test negotiated HTTP/2 with200. These are test-machine timings, not a guarantee of mobile-network speed or full interactive readiness. Host load was0.21 with ample free RAM; no evidence of resource saturation or recent application errors.

## Banner
A staging-only inherited QWeb view injects max-width767px CSS hiding #oe_neutralize_banner. Neutralization remains enabled, native banner view remains active, noindex remains in the page, cron executor remains0 and outbound guard is active. Desktop banner visibility is unchanged to honor the mobile-only UI scope. Reapply deploy/contabo/staging_mobile_banner.py after a future DB refresh; commit its transaction only after verifying the target is the neutralized staging clone.

## Persistence and rollback
Pre-change Nginx configuration backed up privately under /root/somot-provision. Nginx syntax test and graceful reload passed; staging web/proof/guard and production web are active. Renderer has explicit basic_auth/http2/compress_assets booleans. Staging settings opt out of BasicAuth and enable HTTP/2/compression; omitted basic_auth still defaults to protection for newly provisioned staging. Four renderer tests pass. Production configuration and local UAT were not changed. For rollback, restore the saved staging Nginx config and deactivate only the staging mobile banner override; do not disable neutralization.
