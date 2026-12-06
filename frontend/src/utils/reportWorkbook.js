export async function reportWorkbook(report, month, customerId = null) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const rows = (report.customers || []).filter(row => customerId === null || row.customer_id === customerId);
  const entries = (report.deliveries || []).filter(row => customerId === null || row.customer_id === customerId);
  const summary = book.addWorksheet("Monthly Summary");
  summary.addRow(["Month", month]);
  summary.addRow(["Customer", "Delivered litres", "Present days", "Absent days", "Total purchased (INR)"]);
  rows.forEach(row => summary.addRow([row.name, Number(row.litres), row.present, row.absent, Number(row.amount)]));
  const total = rows.reduce((sum, row) => sum + Math.round(Number(row.amount) * 100), 0) / 100;
  summary.addRow(["Total", rows.reduce((sum, row) => sum + Number(row.litres), 0), rows.reduce((sum, row) => sum + row.present, 0), rows.reduce((sum, row) => sum + row.absent, 0), total]);
  const detail = book.addWorksheet("Deliveries");
  detail.addRow(["Date", "Customer", "Attendance", "Actual litres", "Saved rate (INR/L)", "Amount (INR)"]);
  entries.forEach(row => detail.addRow([row.day, row.name, row.status, Number(row.milk), Number(row.rate), Number(row.amount)]));
  const sheets = [[summary, 2], [detail, 1]];
  if (customerId === null && Array.isArray(report.expenses)) {
    summary.addRow([]);
    summary.addRow(["Financial Summary", "Amount (INR)"]);
    summary.addRow(["Total Milk Sales", Number(report.total_amount)]);
    for (const category of ["Feed & Nutrition", "Vaccination & Medicines", "Staff Management", "Farm Inventory"]) {
      summary.addRow([category, Number(report.expense_categories?.[category] || 0)]);
    }
    summary.addRow(["Total Expenses", Number(report.total_expenses)]);
    summary.addRow(["Net Profit / Loss", Number(report.net_profit)]);
    const expenses = book.addWorksheet("Expenses");
    expenses.addRow(["Date", "Category", "Description", "Amount (INR)", "Payment Status", "Paid Date"]);
    report.expenses.forEach(row => expenses.addRow([row.expense_date, row.category, row.description, Number(row.amount), row.payment_status, row.paid_date || ""]));
    expenses.addRow(["Total Expenses", "", "", Number(report.total_expenses)]);
    expenses.getColumn(4).numFmt = "#,##0.00";
    const categories = book.addWorksheet("Expense Categories");
    categories.addRow(["Expense Category", "Total Amount (INR)"]);
    Object.entries(report.expense_categories || {}).forEach(([name, amount]) => categories.addRow([name, Number(amount)]));
    categories.addRow(["Total Expenses", Number(report.total_expenses)]);
    categories.getColumn(2).numFmt = "#,##0.00";
    sheets.push([expenses, 1], [categories, 1]);
  }
  for (const [sheet, header] of sheets) {
    sheet.views = [{ state: "frozen", ySplit: header }];
    sheet.columns.forEach(column => { column.width = 24; });
    sheet.getRow(header).eachCell(cell => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF166044" } };
    });
  }
  summary.getColumn(5).numFmt = "#,##0.00";
  detail.getColumn(5).numFmt = "#,##0.00";
  detail.getColumn(6).numFmt = "#,##0.00";
  return book;
}
