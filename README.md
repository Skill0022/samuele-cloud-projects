# Serverless Receipt Processing on AWS

**An event-driven AWS pipeline that reads receipts with AI: upload a photo or PDF to S3, and Lambda extracts date, total and merchant with Amazon Textract, stores them in DynamoDB and emails a summary through SES.**
Cloud learning project by Samuele Selvazzo, built on the AWS Free Tier.

> 🇮🇹 La versione italiana è più sotto: [vai all'italiano](#italiano).

## The problem

Expense reports and bookkeeping still mean typing numbers from receipts into spreadsheets: slow, boring and error-prone. Document AI can read the receipt; the cloud can run the whole flow without a server to maintain.

## Architecture

```mermaid
flowchart LR
    U[User] -->|upload image/PDF| S3[(S3 bucket<br/>incoming/)]
    S3 -->|ObjectCreated event| L[Lambda<br/>receipt-processor · Python]
    L -->|extract fields| T[Amazon Textract]
    T -->|date, total, merchant| L
    L --> D[(DynamoDB<br/>receipts)]
    L --> E[Amazon SES<br/>summary email]
    L -.-> CW[CloudWatch Logs]
```

1. A receipt (image or PDF) is uploaded to the `incoming/` prefix of an S3 bucket.
2. The S3 event triggers the Lambda function.
3. Lambda calls Textract and extracts the key fields (receipt ID, date, total, merchant).
4. The fields are saved in the DynamoDB table `receipts` (partition key `receiptId`, sort key `date`).
5. Lambda sends a summary email through SES.
6. Executions and errors are visible in CloudWatch.

## Setup (high level)

| Step | Service | What |
|---|---|---|
| 1 | S3 | Bucket `automated-receipts-<name>` with an `incoming/` prefix |
| 2 | DynamoDB | Table `receipts`, partition key `receiptId`, sort key `date` |
| 3 | SES | Verified sender address in a supported region |
| 4 | IAM | Lambda execution role with least-privilege access to S3, Textract, DynamoDB, SES and CloudWatch Logs |
| 5 | Lambda | Function `receipt-processor` (Python), table name and email in environment variables |
| 6 | S3 → Lambda | `ObjectCreated` trigger on `incoming/` |
| 7 | Test | Upload a sample receipt, check the DynamoDB item and the email |

## What I learned

- Event-driven design: services connected by events instead of a running server.
- IAM roles and least privilege between managed services.
- Using a managed document-AI service (Textract) and mapping its output to a data model.
- NoSQL key design in DynamoDB for simple queries by receipt and date.
- Observability with CloudWatch Logs, and staying inside the Free Tier.

## Status

Completed as a guided lab, following the "Automated Receipt Processing Tool" tutorial by **TechWithLucy** (YouTube). I rebuilt it on my own AWS account and adapted configuration, naming and documentation. Infrastructure as code (AWS SAM or Terraform) is the natural next step.

## Stack

AWS S3 · AWS Lambda (Python) · Amazon Textract · Amazon DynamoDB · Amazon SES · AWS IAM · Amazon CloudWatch

---

## Italiano

**Elaborazione automatica degli scontrini su AWS**, tutta serverless. Carichi la foto o il PDF di uno scontrino su S3, una funzione Lambda usa Amazon Textract per leggere data, importo ed esercente, salva i dati su DynamoDB e manda un'email di riepilogo con SES. Pensato per note spese e contabilità, dove oggi i numeri si ricopiano a mano.

**Cosa ho imparato**. Architettura a eventi, ruoli IAM con permessi minimi, uso di un servizio di AI per i documenti, progettazione delle chiavi su DynamoDB, log su CloudWatch, tutto dentro il Free Tier.

**Crediti**. Progetto guidato, ispirato al tutorial "Automated Receipt Processing Tool" del canale YouTube TechWithLucy. L'ho rifatto sul mio account AWS adattando configurazione, nomi e documentazione.

---

*© 2026 Samuele Selvazzo. Based on a public tutorial by TechWithLucy, credited above.*
