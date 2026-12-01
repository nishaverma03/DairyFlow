from calendar import month_name
from html import escape

WEBSITE = "https://dairyflow.nv200303.workers.dev"


def report_html(report, year, month, test=False):
    period = f"{year:04d}-{month:02d}"
    label = f"{month_name[month]} {year}"
    buyers = [buyer for buyer in report["customers"] if buyer["present"] > 0]
    highlights = sorted(buyers, key=lambda buyer: buyer["amount"], reverse=True)[:5]
    deliveries = sum(buyer["present"] for buyer in buyers)
    rows = "".join(
        f'<tr><td style="padding:14px 0;border-bottom:1px solid #e5ebe5;color:#233d32;">{escape(buyer["name"])}</td>'
        f'<td align="right" style="padding:14px 0;border-bottom:1px solid #e5ebe5;color:#53655b;white-space:nowrap;">{buyer["litres"]:,.3f} L</td>'
        f'<td align="right" style="padding:14px 0;border-bottom:1px solid #e5ebe5;font-weight:bold;white-space:nowrap;">&#8377;{buyer["amount"]:,.2f}</td></tr>'
        for buyer in highlights
    )
    test_note = (
        '<tr><td style="padding:12px 28px;background:#fff2d5;color:#775215;font-size:13px;">'
        'TEST EMAIL &middot; This is a manually requested report.</td></tr>'
        if test else ""
    )
    buyer_section = f"""
      <tr><td class="content" style="padding:28px 28px 8px;">
        <h2 style="margin:0 0 6px;font-size:18px;color:#173c2a;">Buyer highlights</h2>
        <p style="margin:0 0 12px;color:#647267;font-size:13px;">Up to five buyers with the highest purchase totals.</p>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
          <thead><tr>
            <th align="left" style="padding:10px 0;border-bottom:1px solid #cddacd;color:#647267;font-size:12px;">Buyer</th>
            <th align="right" style="padding:10px 0;border-bottom:1px solid #cddacd;color:#647267;font-size:12px;">Milk</th>
            <th align="right" style="padding:10px 0;border-bottom:1px solid #cddacd;color:#647267;font-size:12px;">Purchases</th>
          </tr></thead>
          <tbody>{rows}</tbody>
        </table>
      </td></tr>
    """ if highlights else """
      <tr><td class="content" style="padding:24px 28px;color:#647267;font-size:14px;">
        No milk deliveries were recorded for this month.
      </td></tr>
    """
    return f"""<!doctype html>
<html lang="en"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>DairyFlow report for {label}</title>
<style>
@media only screen and (max-width:480px) {{
  .content {{padding-left:18px!important;padding-right:18px!important;}}
  .total {{font-size:36px!important;}}
  .metric {{font-size:19px!important;}}
}}
</style></head>
<body style="margin:0;padding:0;background:#f0f3ee;color:#173c2a;font-family:Arial,Helvetica,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">
{label}: {report["total_litres"]:,.3f} litres delivered. Monthly purchase total INR {report["total_amount"]:,.2f}. Excel report attached.
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f0f3ee;">
<tr><td align="center" style="padding:24px 8px;">
<table role="presentation" width="620" cellpadding="0" cellspacing="0"
  style="width:100%;max-width:620px;background:#ffffff;border:1px solid #dfe7dc;border-radius:18px;overflow:hidden;">
<tr><td class="content" style="padding:24px 28px;border-bottom:1px solid #e5ebe5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td style="font-size:25px;font-weight:bold;letter-spacing:-1px;color:#12623f;">DairyFlow</td>
    <td align="right" style="font-size:12px;color:#647267;">MONTHLY REPORT</td>
  </tr></table>
</td></tr>
{test_note}
<tr><td class="content" style="padding:30px 28px 24px;background:#123e2b;color:#ffffff;">
  <p style="margin:0 0 12px;color:#bfe0bd;font-size:14px;">{label}</p>
  <h1 style="margin:0 0 20px;font-size:27px;line-height:1.25;letter-spacing:-0.6px;">Your monthly report is ready.</h1>
  <p style="margin:0 0 8px;color:#c9e1ca;font-size:13px;">Total milk purchases</p>
  <p class="total" style="margin:0;font-size:44px;line-height:1.15;font-weight:bold;letter-spacing:-1.5px;">&#8377;{report["total_amount"]:,.2f}</p>
</td></tr>
<tr><td style="background:#123e2b;font-size:0;line-height:0;">
  <img src="{WEBSITE}/report-flow.gif" width="620" height="24" alt=""
       style="display:block;width:100%;height:24px;border:0;" />
</td></tr>
<tr><td class="content" style="padding:24px 28px;background:#eef5e9;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="42%" valign="top">
      <p class="metric" style="margin:0 0 5px;font-size:24px;font-weight:bold;color:#173c2a;">{report["total_litres"]:,.3f} L</p>
      <p style="margin:0;font-size:12px;color:#647267;">Milk delivered</p>
    </td>
    <td width="29%" valign="top" style="padding-left:10px;">
      <p class="metric" style="margin:0 0 5px;font-size:24px;font-weight:bold;color:#173c2a;">{len(buyers)}</p>
      <p style="margin:0;font-size:12px;color:#647267;">Buyers served</p>
    </td>
    <td width="29%" valign="top" style="padding-left:10px;">
      <p class="metric" style="margin:0 0 5px;font-size:24px;font-weight:bold;color:#173c2a;">{deliveries}</p>
      <p style="margin:0;font-size:12px;color:#647267;">Deliveries</p>
    </td>
  </tr></table>
</td></tr>
{buyer_section}
<tr><td class="content" style="padding:20px 28px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
    style="background:#f6f7f3;border:1px solid #e0e6dc;border-radius:12px;">
    <tr><td style="padding:18px;">
      <p style="margin:0 0 6px;font-size:15px;font-weight:bold;color:#173c2a;">Full Excel report attached</p>
      <p style="margin:0 0 8px;font-size:13px;line-height:1.6;color:#647267;">Open the attachment for every buyer's total and the date-wise delivery details.</p>
      <p style="margin:0;font-size:12px;color:#12623f;">DairyFlow-{period}.xlsx</p>
    </td></tr>
  </table>
</td></tr>
<tr><td class="content" style="padding:4px 28px 30px;">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#12623f" style="border-radius:9px;">
    <a href="{WEBSITE}/" style="display:inline-block;padding:14px 22px;color:#ffffff;font-weight:bold;font-size:14px;text-decoration:none;">Open DairyFlow &rarr;</a>
  </td></tr></table>
</td></tr>
<tr><td class="content" style="padding:20px 28px;border-top:1px solid #e5ebe5;color:#738073;font-size:12px;line-height:1.7;">
  Generated from saved DairyFlow deliveries for {label}.<br>
  Later corrections are available in the website's updated reports.
</td></tr>
</table>
</td></tr></table>
</body></html>"""
