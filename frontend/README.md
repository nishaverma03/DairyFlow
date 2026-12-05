# 🥛 DairyFlow

<p align="center">
  <b>Transforming Dairy Management Through Technology</b>
</p>

---

## 🌟 About the Project

**DairyFlow** is a collaborative web development project aimed at creating a modern, user-friendly and efficient platform for dairy management. It is designed to simplify dairy-related workflows, improve organization and provide a digital solution for managing dairy operations.

Our team is working together to build an intuitive platform with a modern interface and a scalable architecture, with future backend integration and additional functionalities.

## 🎯 Our Vision

To make dairy management more organized, accessible and efficient through a smart and easy-to-use digital platform.

## ✨ Key Features

- 🏠 **Landing & Home Page** — An engaging interface to introduce the platform.
- 🔐 **Login Interface** — A user login interface.
- 📊 **Dashboard** — A centralized interface for dairy management activities.
- 🎨 **Modern UI** — A clean, intuitive and user-friendly design.
- 📱 **Responsive Design** — Aiming for accessibility across different screen sizes.
- ⚙️ **Scalable Architecture** — Designed for future backend integration and expansion.

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React | Building interactive UI components |
| Vite | Development and build tool |
| JavaScript | Application functionality |
| CSS | Styling and layout |
| Git | Version control |
| GitHub | Collaborative development |

## 👥 Team

We are a team of developers collaborating to design, develop and improve DairyFlow.

- **Abhishek**
- **Amitash**
- **Nisha Verma**

## 🤝 Collaboration

We use collaborative development practices to build DairyFlow, including:

- Branch-based development
- Version control with Git
- Code sharing and collaboration through GitHub
- Incremental feature development
- Integration of individual contributions

## 🚧 Project Status

**Currently under development.**

The frontend interface is being developed, with backend integration and additional functionalities planned for upcoming phases.

---

<p align="center">
  <b>Building smarter dairy management, together. 💚</b>
</p>


## Expense and report integration

Use **Admin > Expense Management** to add, edit or delete reportable dairy costs.
These entries use the authenticated `/api/expenses` APIs and the backend database.
The expense date determines the monthly report; paid and unpaid costs both count
in expenses, following the backend report calculation. Marking an expense Paid
also saves its paid date.

**Admin > Reports** displays backend expense totals and profit/loss. The full-dairy
Excel download now contains Monthly Summary, Deliveries, Expenses and Expense
Categories. Individual buyer exports continue to include only that buyer's deliveries.

Detailed farm records, staff profiles and salary payment history in the older farm
screens still use device storage. Existing local records are preserved and are **not**
automatically imported or counted again. Record reportable costs in Expense Management;
full staff profile/history synchronization requires corresponding backend APIs.

The report-email button uses the selected month and existing authenticated API.
A pending test-email request ID is retained across navigation/refresh in the current
tab so a lost response can be retried without creating another send. Brevo acceptance
is shown separately from inbox delivery; real delivery must be checked in the mailbox.
