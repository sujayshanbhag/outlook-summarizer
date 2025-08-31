import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 5080;

app.use(helmet());
app.use(express.json({ limit: '1mb' }));
app.use(cors({ origin: ['http://localhost:5173'], credentials: false }));

const limiter = rateLimit({ windowMs: 60 * 1000, max: 60 });
app.use(limiter);

// --- Helpers ---
function htmlToText(html) {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

async function getAppAccessToken() {
  const url = `https://login.microsoftonline.com/${process.env.TENANT_ID}/oauth2/v2.0/token`;
  const params = new URLSearchParams();
  params.append('client_id', process.env.CLIENT_ID);
  params.append('client_secret', process.env.CLIENT_SECRET);
  params.append('scope', 'https://graph.microsoft.com/.default');
  params.append('grant_type', 'client_credentials');
  const resp = await axios.post(url, params, { timeout: 20000 });
  return resp.data.access_token;
}

async function fetchGraphMessages(userEmail, top = 10, folder = 'Inbox') {
  const token = await getAppAccessToken();
  const base = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(userEmail)}`;
  const url = `${base}/mailFolders/${encodeURIComponent(folder)}/messages?$top=${Math.min(top,50)}&$select=id,subject,body,from,receivedDateTime&$orderby=receivedDateTime desc`;
  const { data } = await axios.get(url, { headers: { Authorization: `Bearer ${token}` }, timeout: 20000 });
  return (data.value || []).map(m => ({
    id: m.id,
    subject: m.subject || '',
    from: m.from?.emailAddress?.address || '',
    receivedDateTime: m.receivedDateTime,
    plainBody: htmlToText(m.body?.content || '')
  }));
}

async function loadSampleMessages() {
  const sample = (await import('./sample-emails.json', { assert: { type: 'json' } })).default;
  return sample.map((m, i) => ({
    id: m.id || `sample-${i}`,
    subject: m.subject || '',
    from: m.from || '',
    receivedDateTime: m.receivedDateTime || '',
    plainBody: m.body || ''
  }));
}

async function summarizeWithAOAI(emails, { length = 'short' } = {}) {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT;
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT;
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '2025-01-01-preview';
  if (!endpoint || !apiKey || !deployment) {
    throw new Error('Azure OpenAI not configured');
  }

  const system = `You summarize Outlook emails for business users.
- Include: sender, subject, main point, action items, deadlines.
- Be concise. Length: ${length}.
- Return JSON array: [{"id":"...","subject":"...","from":"...","summary":"...","actions":["..."]}]`;

  const userPayload = emails.map(e => ({
    id: e.id, subject: e.subject, from: e.from, body: e.plainBody
  }));

  const url = `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;
  const body = {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(userPayload).slice(0, 120000) }
    ],
    temperature: 0.2,
    max_tokens: 800
  };

  const resp = await axios.post(url, body, {
    headers: { 'api-key': apiKey, 'Content-Type': 'application/json' },
    timeout: 30000
  });

  const text = resp?.data?.choices?.[0]?.message?.content?.trim() || '[]';
  try {
    return JSON.parse(text);
  } catch {
    return [{ id: 'unknown', subject: 'Parse error', from: '', summary: text, actions: [] }];
  }
}

// --- API ---
app.get('/api/messages/summarize', async (req, res) => {
  const top = Math.min(parseInt(req.query.top || '10', 10), 50);
  const folder = (req.query.folder || 'Inbox').toString();
  const length = (req.query.length || 'short').toString();
  const userEmail = process.env.USER_EMAIL;

  try {
    let emails = [];
    try {
      if (!userEmail) throw new Error('USER_EMAIL not set');
      emails = await fetchGraphMessages(userEmail, top, folder);
    } catch (graphErr) {
      console.warn('Graph failed, falling back to samples:', graphErr?.message);
      emails = await loadSampleMessages();
    }
    if (emails.length === 0) return res.json({ summaries: [], count: 0, source: 'none' });

    const summaries = await summarizeWithAOAI(emails, { length });
    res.json({ summaries, count: emails.length, source: 'graph_or_sample' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to summarize', details: err.message });
  }
});

app.get('/health', (_req, res) => res.json({ ok: true }));

app.listen(PORT, () => console.log(`Server on http://localhost:${PORT}`));
