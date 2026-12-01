from calendar import month_name


def report_html(report, year, month, test=False):
    label = f"{month_name[month]} {year}"
    test_note = (
        '<p style="margin:14px 0 0;font-size:12px;color:#71816f;">Test report requested from DairyFlow.</p>'
        if test else ""
    )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DairyFlow monthly report</title>
</head>
<body style="margin:0;padding:0;background:#f5f8f3;font-family:Arial,Helvetica,sans-serif;color:#31443a;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f8f3;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="560" cellpadding="0" cellspacing="0"
  style="width:100%;max-width:560px;background:#ffffff;border:1px solid #dfe8dc;border-top:4px solid #2b8054;border-radius:10px;">
<tr><td style="padding:22px 24px;background:#edf6e9;border-bottom:1px solid #dfe8dc;">
  <p style="margin:0 0 7px;font-size:23px;font-weight:bold;letter-spacing:-0.6px;color:#17613d;">DairyFlow</p>
  <p style="margin:0;font-size:13px;color:#59705d;">Monthly report &middot; {label}</p>
</td></tr>
<tr><td style="padding:26px 24px;font-size:15px;line-height:1.75;">
  <p style="margin:0 0 12px;">Hello Admin,</p>
  <p style="margin:0 0 12px;">Your DairyFlow report for <strong>{label}</strong> is attached.</p>
  <p style="margin:0 0 12px;color:#17613d;"><strong>{report["total_litres"]:,.3f} litres delivered &middot; &#8377;{report["total_amount"]:,.2f} total purchases</strong></p>
  <p style="margin:0;">Open the Excel attachment for the complete buyer totals and delivery details.</p>
  {test_note}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""
