import frappe


@frappe.whitelist()
def send_call_signal(to_user, signal_type, data="", call_log_name=None):
    """
    Send WebRTC signaling messages between users via Frappe Realtime.

    signal_type options:
        call-request | answer | ice-candidate | call-rejected | call-ended
    """
    from_user = frappe.session.user

    if not frappe.db.exists("User", to_user):
        frappe.throw("User not found")

    frappe.publish_realtime(
        event="call_signal",
        message={
            "from_user": from_user,
            "signal_type": signal_type,
            "data": data,
            "call_log_name": call_log_name,
        },
        user=to_user
    )

    return {"status": "sent"}


@frappe.whitelist()
def create_call_log(to_user):
    """Create a Call Log record when a call is initiated."""
    doc = frappe.get_doc({
        "doctype": "Call Log",
        "from_user": frappe.session.user,
        "to_user": to_user,
        "status": "Initiated",
        "started_at": frappe.utils.now_datetime(),   # ✅ FIX #3: save start time
    })
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    return doc.name


@frappe.whitelist()
def update_call_log(call_log_name, status):
    """Update call status: Answered | Rejected | Missed | Ended"""
    if not call_log_name:
        return

    doc = frappe.get_doc("Call Log", call_log_name)
    doc.status = status

    # ✅ FIX #2: save ended_at and duration when call finishes
    if status in ("Ended", "Rejected", "Missed"):
        doc.ended_at = frappe.utils.now_datetime()
        if doc.started_at:
            diff = (doc.ended_at - doc.started_at).total_seconds()
            doc.duration = int(diff)

    doc.save(ignore_permissions=True)
    frappe.db.commit()
    return doc.name


@frappe.whitelist()
def get_online_users_with_status():
    """Return all system users with online/offline status."""
    current = frappe.session.user
    users = frappe.get_all(
        "User",
        filters={
            "enabled": 1,
            "name": ["not in", [current, "Guest", "Administrator"]],
            "user_type": "System User",
        },
        fields=["name", "full_name", "user_image", "last_active"],
        order_by="full_name asc",
    )

    now = frappe.utils.now_datetime()
    for u in users:
        if u.last_active:
            diff = (now - u.last_active).total_seconds()
            u["is_online"] = diff < 300  # online if active in last 5 minutes
        else:
            u["is_online"] = False

    # Sort online users first
    users.sort(key=lambda x: x["is_online"], reverse=True)

    return users


@frappe.whitelist()
def get_call_logs():
    """Return call logs involving the current user (sent OR received)."""
    current = frappe.session.user

    # ✅ FIX #1: use raw SQL so OR condition works correctly
    logs = frappe.db.sql("""
        SELECT
            name, from_user, to_user,
            status, started_at, ended_at, duration
        FROM `tabCall Log`
        WHERE from_user = %s OR to_user = %s
        ORDER BY started_at DESC
        LIMIT 50
    """, (current, current), as_dict=True)

    return logs
