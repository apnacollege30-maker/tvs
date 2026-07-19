import React, { useState } from 'react';
import { Copy, Check, FileCode, Workflow, Link2, Settings2, Sparkles, HelpCircle } from 'lucide-react';
import { motion } from 'motion/react';

export default function AutomationGuide() {
  const [copied, setCopied] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const appsScriptCode = `/**
 * TVS Freshers Recruitment System - Automated Filtering Apps Script
 * Deploy as an installable trigger "On Form Submit" inside the linked spreadsheet
 */

const RECIPIENT_EMAIL = "apnacollege30@gmail.com"; // HR operations mailbox
const MIN_PERCENTAGE = 60.0; // Cut-off score
const MAX_AGE = 28;
const MIN_AGE = 18;

function onFormSubmitTrigger(e) {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Applicants");
    const lastRow = sheet.getLastRow();
    const rowValues = sheet.getRange(lastRow, 1, 1, sheet.getLastColumn()).getValues()[0];

    // Read mapped values (Indices match database schema)
    const timestamp = rowValues[0];
    const candidateName = rowValues[1];
    const age = parseInt(rowValues[4]);
    const mobile = rowValues[6];
    const email = rowValues[8];
    const qualification = rowValues[16];
    const scoreText = rowValues[21]; // Percentage / CGPA

    // Parse score percentage
    const scoreVal = parseFloat(scoreText.replace(/[^0-9.]/g, ''));

    // Screening Logic
    let isApproved = true;
    let rejectionReason = [];

    if (age < MIN_AGE || age > MAX_AGE) {
      isApproved = false;
      rejectionReason.push("Age limit bracket (18-28) violated.");
    }

    if (!isNaN(scoreVal) && scoreVal < MIN_PERCENTAGE) {
      isApproved = false;
      rejectionReason.push("Academic Percentage/CGPA falls below the 60% minimum benchmark.");
    }

    if (isApproved) {
      // 1. Mark status as Screened
      sheet.getRange(lastRow, 33).setValue("Screened"); // Column AG is Status

      // 2. Email candidate with approval
      sendHRNotification(candidateName, email, qualification, scoreText, true);
    } else {
      // 1. Mark status as Rejected
      sheet.getRange(lastRow, 33).setValue("Rejected");
      
      // 2. Notify HR of filtered candidate
      sendHRNotification(candidateName, email, qualification, scoreText, false, rejectionReason.join(", "));
    }
  } catch (error) {
    Logger.log("Trigger error: " + error.toString());
  }
}

function sendHRNotification(name, email, qualification, score, approved, reason) {
  const subject = approved 
    ? "TVS Screening Alert: Approved Candidate Profile - " + name
    : "TVS Screening Alert: Filtered Candidate Profile - " + name;

  const htmlBody = approved
    ? \`
      <div style="font-family: Arial, sans-serif; max-width: 500px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #142e5c; margin-top:0;">Candidate Approved</h2>
        <p>A new fresher application has successfully cleared the initial screening benchmarks.</p>
        <p><strong>Name:</strong> \${name}<br>
        <strong>Degree:</strong> \${qualification}<br>
        <strong>Academic Record:</strong> \${score}<br>
        <strong>Email:</strong> \${email}</p>
        <p style="color: #10b981; font-weight:bold;">✓ Marked as "Screened" inside Google Sheet registry.</p>
      </div>\`
    : \`
      <div style="font-family: Arial, sans-serif; max-width: 500px; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
        <h2 style="color: #dc2626; margin-top:0;">Candidate Filtered Out</h2>
        <p>An application was registered but did not clear screening criteria.</p>
        <p><strong>Name:</strong> \${name}<br>
        <strong>Degree:</strong> \${qualification}<br>
        <strong>Academic Record:</strong> \${score}</p>
        <p><strong>Rejection Cause:</strong> <span style="color:#dc2626; font-weight:bold;">\${reason}</span></p>
        <p style="color: #6b7280; font-style:italic;">Candidate marked as "Rejected" inside Google Sheet registry.</p>
      </div>\`;

  GmailApp.sendEmail(RECIPIENT_EMAIL, subject, "", { htmlBody: htmlBody });
}`;

  const n8nJsonWorkflow = `{
  "nodes": [
    {
      "parameters": {
        "pollTimes": {
          "item": [
            {
              "mode": "everyMinute"
            }
          ]
        },
        "documentId": {
          "__rl": true,
          "value": "YOUR_SPREADSHEET_ID_HERE",
          "mode": "list",
          "cachedResultName": "TVS Freshers Recruitment Database"
        },
        "sheetName": "Applicants",
        "options": {}
      },
      "id": "1",
      "name": "Google Sheets Trigger",
      "type": "n8n-nodes-base.googleSheetsTrigger",
      "typeVersion": 1,
      "position": [250, 250]
    },
    {
      "parameters": {
        "conditions": {
          "number": [
            {
              "value1": "={{ $json.Age }}",
              "operation": "largerEqual",
              "value2": 18
            },
            {
              "value1": "={{ $json.Age }}",
              "operation": "lessEqual",
              "value2": 28
            }
          ]
        }
      },
      "id": "2",
      "name": "Screening Matrix",
      "type": "n8n-nodes-base.if",
      "typeVersion": 1,
      "position": [450, 250]
    },
    {
      "parameters": {
        "resource": "gmail",
        "operation": "send",
        "to": "={{ $json['Email Address'] }}",
        "subject": "Application Confirmed - Brakes India TVS",
        "html": "<h3>Dear {{ $json['Full Name'] }}</h3><p>Your application was successfully screened. Our HR Team will contact you.</p>"
      },
      "id": "3",
      "name": "Send Confirmation Email",
      "type": "n8n-nodes-base.gmail",
      "typeVersion": 2,
      "position": [650, 150]
    }
  ]
}`;

  return (
    <div id="automation-guide-container" className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* LEFT COLUMN: GUIDES */}
      <div className="lg:col-span-1 space-y-6">
        {/* Step-by-Step Linking Form */}
        <div className="bg-white rounded-xl shadow-sm border-[1px] border-slate-200/80 p-6 space-y-4">
          <div className="flex items-center space-x-3 mb-2">
            <div className="p-2 bg-blue-50 text-blue-700 rounded">
              <Link2 size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">Form & Sheets Link Guide</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Link your newly deployed Google Form to synchronize candidate profiles seamlessly in your Google Spreadsheet database.
          </p>

          <ol className="space-y-3.5 text-xs text-slate-600 list-decimal pl-4 leading-relaxed font-medium">
            <li>
              Open your <strong>Google Form</strong> in edit mode.
            </li>
            <li>
              Navigate to the <strong className="text-slate-900">Responses</strong> tab in the middle of the screen.
            </li>
            <li>
              Click the green <strong className="text-emerald-700 font-bold">Link to Sheets</strong> button located on the top right.
            </li>
            <li>
              Select <strong className="text-slate-900">"Select existing spreadsheet"</strong> and click <strong className="text-slate-900">Select</strong>.
            </li>
            <li>
              Choose the created <strong className="text-blue-700">TVS Freshers Recruitment Database</strong> file.
            </li>
            <li>
              Every incoming response will now register as a structured row automatically.
            </li>
          </ol>
        </div>

        {/* n8n Recommendation Card */}
        <div className="bg-white rounded-xl shadow-sm border-[1px] border-slate-200/80 p-6 space-y-3">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-50 text-blue-700 rounded">
              <Workflow size={18} />
            </div>
            <h3 className="font-bold text-slate-900 text-sm">n8n Automation</h3>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Configure n8n workflows to scale candidate triggers without typing code. We suggest setting up a Google Sheet Trigger node to poll for rows, connected to a Screening condition node, routing to a Gmail & Google Calendar scheduler.
          </p>
          <div className="p-3 bg-blue-50/50 rounded border border-blue-100 flex items-start gap-2 text-xs text-blue-900">
            <Sparkles size={16} className="text-blue-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Provides near-zero delay polling, advanced Slack/WhatsApp notification nodes, and smart file routing triggers.
            </p>
          </div>
        </div>
      </div>

      {/* RIGHT COLUMN: CODES AND WORKFLOWS */}
      <div className="lg:col-span-2 space-y-6">
        {/* Apps Script Block */}
        <div className="bg-white rounded-xl shadow-sm border-[1px] border-slate-200/80 overflow-hidden">
          <div className="p-5 border-b-[1px] border-slate-200 flex justify-between items-center bg-slate-50">
            <div className="flex items-center space-x-2.5">
              <FileCode className="text-blue-700" size={20} />
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Google Apps Script Filtering</h3>
                <p className="text-[10px] text-slate-400">Add directly via Extensions &gt; Apps Script in your Spreadsheet</p>
              </div>
            </div>
            <button
              onClick={() => copyToClipboard(appsScriptCode, 'apps_script')}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-white border-[1px] border-slate-200 hover:border-slate-400 rounded text-xs font-semibold text-slate-700 transition-all cursor-pointer"
            >
              {copied === 'apps_script' ? (
                <>
                  <Check size={12} className="text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={12} />
                  <span>Copy Code</span>
                </>
              )}
            </button>
          </div>
          <div className="p-4 bg-slate-900 overflow-x-auto max-h-[320px] border-t-[1px] border-slate-850">
            <pre className="text-[10px] text-slate-300 font-mono leading-relaxed">{appsScriptCode}</pre>
          </div>
        </div>

        {/* n8n JSON schema block */}
        <div className="bg-white rounded-xl shadow-sm border-[1px] border-slate-200/80 overflow-hidden">
          <div className="p-5 border-b-[1px] border-slate-200 flex justify-between items-center bg-slate-50">
            <div className="flex items-center space-x-2.5">
              <Workflow className="text-blue-700" size={20} />
              <div>
                <h3 className="font-bold text-slate-900 text-sm">n8n JSON Workflow Template</h3>
                <p className="text-[10px] text-slate-400">Copy and paste directly into your n8n workflow canvas</p>
              </div>
            </div>
            <button
              onClick={() => copyToClipboard(n8nJsonWorkflow, 'n8n_json')}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-white border-[1px] border-slate-200 hover:border-slate-400 rounded text-xs font-semibold text-slate-700 transition-all cursor-pointer"
            >
              {copied === 'n8n_json' ? (
                <>
                  <Check size={12} className="text-emerald-600" />
                  <span className="text-emerald-700 font-bold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy size={12} />
                  <span>Copy JSON</span>
                </>
              )}
            </button>
          </div>
          <div className="p-4 bg-slate-900 overflow-x-auto max-h-[180px] border-t-[1px] border-slate-850">
            <pre className="text-[10px] text-slate-300 font-mono leading-relaxed">{n8nJsonWorkflow}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
