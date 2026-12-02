from calendar import month_name


def report_html(report, year, month, test=False):
    label = f"{month_name[month]} {year}"
    period = f"{year:04d}-{month:02d}"
    buyers = [buyer for buyer in report["customers"] if buyer["present"] > 0]
    deliveries = sum(buyer["present"] for buyer in buyers)
    test_note = (
        '<tr><td style="padding:11px 24px;background:#fff3d9;color:#78561c;font-size:12px;">'
        'TEST EMAIL &middot; Manually requested report.</td></tr>'
        if test else ""
    )
    return f"""<!doctype html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>DairyFlow monthly report</title>
<style>@media only screen and (max-width:480px) {{
.content {{padding-left:18px!important;padding-right:18px!important;}}
.total {{font-size:36px!important;}}
.metric {{font-size:20px!important;}}
}}</style></head>
<body style="margin:0;padding:0;background:#f3f6f1;font-family:Arial,Helvetica,sans-serif;color:#234233;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f6f1;">
<tr><td align="center" style="padding:24px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0"
 style="width:100%;max-width:600px;background:#ffffff;border:1px solid #dbe6da;border-radius:12px;overflow:hidden;">
<tr><td align="center" bgcolor="#17613d"
 style="padding:28px 24px;background-color:#17613d;background-image:linear-gradient(115deg,#123e2b,#2b8b57);color:#ffffff;">
 <h1 style="margin:0 0 9px;font-size:28px;letter-spacing:-0.5px;">DairyFlow</h1>
 <p style="margin:0;color:#e0efdc;font-size:14px;">Monthly purchase report</p>
</td></tr>
{test_note}
<tr><td class="content" style="padding:28px 26px 24px;">
 <p style="margin:0 0 10px;color:#657b69;font-size:14px;">{label}</p>
 <h2 style="margin:0 0 22px;color:#18472e;font-size:23px;line-height:1.3;">Your monthly report is ready.</h2>
 <p style="margin:0 0 8px;color:#657b69;font-size:13px;">Total milk purchases</p>
 <p class="total" style="margin:0;color:#17613d;font-size:42px;line-height:1.2;font-weight:bold;letter-spacing:-1px;">&#8377;{report["total_amount"]:,.2f}</p>
</td></tr>
<tr><td class="content" style="padding:22px 26px;background:#edf5e8;border-top:1px solid #dfe9d9;border-bottom:1px solid #dfe9d9;">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
  <td width="42%" valign="top">
   <p class="metric" style="margin:0 0 6px;font-weight:bold;font-size:24px;color:#234233;">{report["total_litres"]:,.3f} L</p>
   <p style="margin:0;color:#657b69;font-size:12px;">Milk delivered</p>
  </td>
  <td width="29%" valign="top" style="padding-left:8px;">
   <p class="metric" style="margin:0 0 6px;font-weight:bold;font-size:24px;color:#234233;">{len(buyers)}</p>
   <p style="margin:0;color:#657b69;font-size:12px;">Buyers served</p>
  </td>
  <td width="29%" valign="top" style="padding-left:8px;">
   <p class="metric" style="margin:0 0 6px;font-weight:bold;font-size:24px;color:#234233;">{deliveries}</p>
   <p style="margin:0;color:#657b69;font-size:12px;">Deliveries</p>
  </td>
 </tr></table>
</td></tr>
<tr><td class="content" style="padding:24px 26px;">
 <p style="margin:0 0 10px;font-size:15px;font-weight:bold;color:#234233;">Your Excel report is attached.</p>
 <p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#657b69;">Open the attachment for all buyer totals and date-wise delivery details for {label}.</p>
 <p style="margin:0;font-size:12px;color:#17613d;">DairyFlow-{period}.xlsx</p>
</td></tr>
</table>
</td></tr></table>
</body></html>"""
