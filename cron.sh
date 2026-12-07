#!/bin/bash

# Script: setup_cron_jobs.sh
# Description: Installs cron jobs for automatic sync endpoints

# Load SYNC_API_KEY from .env.production
ENV_FILE=".env.production"

# Padira's sync routes belong to the main app on port 3000.  Do not
# probe the worker or a stale legacy port first: a 404 from that service would
# otherwise be treated as the final sync result.
APP_PORT="${SYNC_APP_PORT:-${APP_PORT:-3000}}"

if [ ! -f "$ENV_FILE" ]; then
    echo "Error: $ENV_FILE file not found!"
    exit 1
fi

# Extract SYNC_API_KEY from .env file. The middleware protects /api/sync/*
# with this dedicated key, not the JWT signing secret.
SYNC_API_KEY=$(grep -E '^SYNC_API_KEY=' "$ENV_FILE" | cut -d '=' -f2- | sed 's/^["'\''"]//; s/["'\''"]$//')

if [ -z "$SYNC_API_KEY" ]; then
    echo "Error: SYNC_API_KEY not found in $ENV_FILE"
    exit 1
fi

# Create log directory with user permissions. /var/log may be root-owned on the
# server, so keep cron logs in the user's home directory.
LOG_DIR="$HOME/sync-logs"
mkdir -p "$LOG_DIR"

# Get curl full path
CURL_PATH=$(which curl)
if [ -z "$CURL_PATH" ]; then
    echo "Error: curl not found. Please install curl first."
    exit 1
fi

# Create a wrapper script to handle special characters properly
WRAPPER_SCRIPT="$HOME/cron_sync_wrapper.sh"
cat > "$WRAPPER_SCRIPT" << EOF
#!/bin/bash
# Wrapper script for cron sync jobs

API_KEY="$SYNC_API_KEY"
LOG_DIR="$LOG_DIR"
CURL="$CURL_PATH"

# Ensure log directory exists
mkdir -p "\$LOG_DIR"

# Function to log with timestamp
log_message() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] \$1" >> "\$LOG_DIR/\$2"
}

call_sync_endpoint() {
    local path="\$1"
    local response_file="\$2"
    local code

    code=\$(\$CURL -s -o "\$response_file" -w "%{http_code}" \\
        --connect-timeout 5 --max-time 120 \\
        -X GET "http://127.0.0.1:${APP_PORT}\$path" \\
        -H "X-API-Key: \$API_KEY" || true)
    echo "\$code"
}

# Prevent overlapping cron invocations from issuing duplicate sync requests.
LOCK_FILE="\$LOG_DIR/sync-\$1.lock"
exec 9>"\$LOCK_FILE"
if ! flock -n 9; then
    log_message "Skipped: another \$1 invocation still holds the lock" "sync_\$1.log"
    exit 0
fi

# Do not let the next minute's cron invocation overlap a slow HTTP call for the
# same stream. The database unique lease in sync_jobs is the cross-host guard;
# this lock removes needless duplicate local triggers before they reach it.
LOCK_FILE="\$LOG_DIR/sync-\$1.lock"
exec 9>"\$LOCK_FILE"
if ! flock -n 9; then
    log_message "Skipped: another \$1 invocation still holds the lock" "sync_\$1.log"
    exit 0
fi

case "\$1" in
    "stock-from")
        log_message "Starting stock-from-services sync" "sync_stock_from.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/stock-from-services' /tmp/response.txt)
        
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "✓ Success: stock-from-services (HTTP \$HTTP_CODE)" "sync_stock_from.log"
        else
            log_message "✗ Failed: stock-from-services (HTTP \$HTTP_CODE)" "sync_stock_from.log"
            log_message "Response: \$(cat /tmp/response.txt 2>/dev/null)" "sync_stock_from.log"
            rm -f /tmp/response.txt
            exit 1
        fi
        rm -f /tmp/response.txt
        ;;
        
    "stock-to")
        log_message "Starting stock-to-services sync" "sync_stock_to.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/stock-to-services' /tmp/response.txt)
        
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "✓ Success: stock-to-services (HTTP \$HTTP_CODE)" "sync_stock_to.log"
        else
            log_message "✗ Failed: stock-to-services (HTTP \$HTTP_CODE)" "sync_stock_to.log"
            log_message "Response: \$(cat /tmp/response.txt 2>/dev/null)" "sync_stock_to.log"
            rm -f /tmp/response.txt
            exit 1
        fi
        rm -f /tmp/response.txt
        ;;
        
    "orders")
        log_message "Starting orders-from-services sync" "sync_orders.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/orders-from-services' /tmp/response.txt)
        
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "✓ Success: orders-from-services (HTTP \$HTTP_CODE)" "sync_orders.log"
        else
            log_message "✗ Failed: orders-from-services (HTTP \$HTTP_CODE)" "sync_orders.log"
            log_message "Response: \$(cat /tmp/response.txt 2>/dev/null)" "sync_orders.log"
            rm -f /tmp/response.txt
            exit 1
        fi
        rm -f /tmp/response.txt
        ;;
        
    "inventory-risk")
        log_message "Starting inventory risk sweep" "sync_inventory_risk.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/inventory-risk' /tmp/inventory_risk_response.txt)
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "Success: inventory-risk (HTTP \$HTTP_CODE)" "sync_inventory_risk.log"
        else
            log_message "Failed: inventory-risk (HTTP \$HTTP_CODE)" "sync_inventory_risk.log"
            log_message "Response: \$(cat /tmp/inventory_risk_response.txt 2>/dev/null)" "sync_inventory_risk.log"
            rm -f /tmp/inventory_risk_response.txt
            exit 1
        fi
        rm -f /tmp/inventory_risk_response.txt
        ;;

    "abandoned-checkout")
        log_message "Starting abandoned checkout sweep" "sync_abandoned_checkout.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/abandoned-checkout' /tmp/abandoned_checkout_response.txt)
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "Success: abandoned-checkout (HTTP \$HTTP_CODE)" "sync_abandoned_checkout.log"
        else
            log_message "Failed: abandoned-checkout (HTTP \$HTTP_CODE)" "sync_abandoned_checkout.log"
            log_message "Response: \$(cat /tmp/abandoned_checkout_response.txt 2>/dev/null)" "sync_abandoned_checkout.log"
            rm -f /tmp/abandoned_checkout_response.txt
            exit 1
        fi
        rm -f /tmp/abandoned_checkout_response.txt
        ;;

    "sms-campaigns")
        log_message "Starting SMS campaigns" "sync_sms_campaigns.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/sms-campaigns' /tmp/sms_campaigns_response.txt)
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "Success: sms-campaigns (HTTP \$HTTP_CODE)" "sync_sms_campaigns.log"
        else
            log_message "Failed: sms-campaigns (HTTP \$HTTP_CODE)" "sync_sms_campaigns.log"
            log_message "Response: \$(cat /tmp/sms_campaigns_response.txt 2>/dev/null)" "sync_sms_campaigns.log"
            rm -f /tmp/sms_campaigns_response.txt
            exit 1
        fi
        rm -f /tmp/sms_campaigns_response.txt
        ;;

    "tapin-status")
        log_message "Starting Tapin status sync" "sync_tapin_status.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/tapin-status' /tmp/tapin_status_response.txt)
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "Success: tapin-status (HTTP \$HTTP_CODE)" "sync_tapin_status.log"
        else
            log_message "Failed: tapin-status (HTTP \$HTTP_CODE)" "sync_tapin_status.log"
            log_message "Response: \$(cat /tmp/tapin_status_response.txt 2>/dev/null)" "sync_tapin_status.log"
            rm -f /tmp/tapin_status_response.txt
            exit 1
        fi
        rm -f /tmp/tapin_status_response.txt
        ;;

    "invoice-maintenance")
        log_message "Starting invoice maintenance" "sync_invoice_maintenance.log"
        HTTP_CODE=\$(call_sync_endpoint '/api/sync/invoice-maintenance' /tmp/invoice_maintenance_response.txt)
        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "Success: invoice-maintenance (HTTP \$HTTP_CODE)" "sync_invoice_maintenance.log"
        else
            log_message "Failed: invoice-maintenance (HTTP \$HTTP_CODE)" "sync_invoice_maintenance.log"
            log_message "Response: \$(cat /tmp/invoice_maintenance_response.txt 2>/dev/null)" "sync_invoice_maintenance.log"
            rm -f /tmp/invoice_maintenance_response.txt
            exit 1
        fi
        rm -f /tmp/invoice_maintenance_response.txt
        ;;

    "seo")
        # Autonomous SEO pass. "trends" forces a keyword refresh first (daily);
        # otherwise the worker refreshes trends only when the store is empty.
        SEO_PATH='/api/sync/seo/run'
        if [ "\$2" = "trends" ]; then SEO_PATH='/api/sync/seo/run?trends=1'; fi
        # Daily heavier pass: body-rewrite suggestions + occasion landing-page
        # drafts (both await admin approval), PLUS the rate-limited Google work —
        # URL Inspection (real index state, which drives the engine's repair
        # priority) and sitemap submit/health. These only run here, not per-tick.
        if [ "\$2" = "content" ]; then SEO_PATH='/api/sync/seo/run?suggest=1&landing=1&inspect=1&sitemap=1'; fi
        log_message "Starting autonomous SEO pass (\$SEO_PATH)" "sync_seo.log"
        HTTP_CODE=\$(call_sync_endpoint "\$SEO_PATH" /tmp/seo_response.txt)

        if [ "\$HTTP_CODE" = "200" ]; then
            log_message "✓ Success: seo (HTTP \$HTTP_CODE) \$(cat /tmp/seo_response.txt 2>/dev/null)" "sync_seo.log"
        else
            log_message "✗ Failed: seo (HTTP \$HTTP_CODE)" "sync_seo.log"
            log_message "Response: \$(cat /tmp/seo_response.txt 2>/dev/null)" "sync_seo.log"
            rm -f /tmp/seo_response.txt
            exit 1
        fi
        rm -f /tmp/seo_response.txt
        ;;

    *)
        echo "Usage: \$0 {stock-from|stock-to|orders|inventory-risk|abandoned-checkout|sms-campaigns|tapin-status|invoice-maintenance|seo}"
        exit 1
        ;;
esac
EOF

chmod +x "$WRAPPER_SCRIPT"

# Define the cron jobs using the wrapper script. Orders run first because new
# marketplace orders are user-facing; stock reconciliation can follow.
CRON_JOBS=(
    "* * * * * $WRAPPER_SCRIPT orders"
    "* * * * * $WRAPPER_SCRIPT inventory-risk"
    "*/2 * * * * $WRAPPER_SCRIPT abandoned-checkout"
    "* * * * * $WRAPPER_SCRIPT sms-campaigns"
    "*/5 * * * * $WRAPPER_SCRIPT tapin-status"
    "*/2 * * * * $WRAPPER_SCRIPT invoice-maintenance"
    "* * * * * sleep 20; $WRAPPER_SCRIPT stock-to"
    "* * * * * sleep 40; $WRAPPER_SCRIPT stock-from"
    "0 * * * * $WRAPPER_SCRIPT seo"
    "30 3 * * * $WRAPPER_SCRIPT seo trends"
    "0 4 * * * $WRAPPER_SCRIPT seo content"
)

# Function to add cron jobs
add_cron_jobs() {
    local temp_cron="/tmp/crontab_temp_$$"
    
    # Get existing crontab or create empty one
    crontab -l 2>/dev/null > "$temp_cron" || touch "$temp_cron"
    
    # Add PATH and SHELL to crontab if not already there
    if ! grep -q "^PATH=" "$temp_cron" 2>/dev/null; then
        echo "PATH=/usr/local/bin:/usr/bin:/bin" >> "$temp_cron"
        echo "SHELL=/bin/bash" >> "$temp_cron"
        echo "" >> "$temp_cron"
    fi

    # Reinstall this script's cron entries every time. The wrapper path is
    # dedicated to sync jobs, so removing all matching lines clears older
    # schedules, sleep offsets, and duplicates in one pass.
    grep -vF "$WRAPPER_SCRIPT" "$temp_cron" > "${temp_cron}.next" || true
    mv "${temp_cron}.next" "$temp_cron"

    echo "" >> "$temp_cron"
    for job in "${CRON_JOBS[@]}"; do
        echo "➕ Installing job: ${job#* }"
        echo "$job" >> "$temp_cron"
    done

    # Install the cleaned crontab even when the same jobs already existed,
    # because stale duplicate lines may have been removed above.
    crontab "$temp_cron"
    echo "✅ Installed current sync cron schedule"
    
    # Clean up
    rm -f "$temp_cron"
}

# Test the wrapper script immediately
test_wrapper() {
    echo ""
    echo "Testing wrapper script..."
    echo "----------------------------------------"
    
    if "$WRAPPER_SCRIPT" stock-to; then
        echo "✅ Test successful! Check logs at $LOG_DIR/sync_stock_to.log"
    else
        echo "❌ Test failed. Please check:"
        echo "   1. Is your Node.js server running on port 3000?"
        echo "   2. Is the API endpoint correct?"
        echo "   3. Check the log file for details: $LOG_DIR/sync_stock_to.log"
    fi
}

# Main execution
echo "========================================="
echo "Setting up cron jobs"
echo "========================================="
echo "SYNC_API_KEY loaded from $ENV_FILE"
echo "Log directory: $LOG_DIR"
echo "Wrapper script: $WRAPPER_SCRIPT"
echo "----------------------------------------"

add_cron_jobs

echo "----------------------------------------"
echo "Current crontab:"
echo "========================================="
crontab -l 2>/dev/null || echo "No crontab found"
echo "========================================="

# Ask if user wants to test
echo ""
read -p "Do you want to test the jobs immediately? (y/n): " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    test_wrapper
fi

echo ""
echo "To monitor logs in real-time:"
echo "  tail -f $LOG_DIR/sync_*.log"
echo ""
echo "To check cron service status:"
echo "  sudo systemctl status cron"
echo ""
echo "To view cron execution logs:"
echo "  sudo grep CRON /var/log/syslog | tail -20"
