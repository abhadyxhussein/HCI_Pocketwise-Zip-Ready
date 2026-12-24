const crypto = require('node:crypto');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');

const app = express();
const port = Number(process.env.API_PORT || 3000);
const dataFile = path.join(__dirname, 'pocketwise-data.json');
const usersFile = path.join(__dirname, 'pocketwise-users.json');

const emptyAccountData = {
  entries: [],
  budgets: [],
  goals: []
};

app.use(express.json({ limit: '1mb' }));

// Read account records from the local project file.
function readUsers() {
  try {
    return JSON.parse(fs.readFileSync(usersFile, 'utf8'));
  } catch {
    return [];
  }
}

function writeUsers(users) {
  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email
  };
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64);
}

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ error: 'Enter a name between 2 and 60 characters.' });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const users = readUsers();
  const emailIsTaken = users.some(user => user.email === email);

  if (emailIsTaken) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const user = {
    id: crypto.randomUUID(),
    name,
    email,
    salt,
    passwordHash: hashPassword(password, salt).toString('hex')
  };

  users.push(user);
  writeUsers(users);
  writeUserData(user.id, structuredClone(emptyAccountData));

  return res.status(201).json(toPublicUser(user));
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const user = readUsers().find(account => account.email === email);

  if (!user || !password) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  const submittedHash = hashPassword(password, user.salt);
  const savedHash = Buffer.from(user.passwordHash, 'hex');
  const passwordsMatch = savedHash.length === submittedHash.length
    && crypto.timingSafeEqual(savedHash, submittedHash);

  if (!passwordsMatch) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  return res.json(toPublicUser(user));
});

// Each account's financial data lives under its account ID in one local JSON file.
function readDataStore() {
  try {
    const store = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    return store && store.users ? store : { users: {} };
  } catch {
    return { users: {} };
  }
}

function writeUserData(userId, data) {
  const store = readDataStore();
  store.users[userId] = data;
  fs.writeFileSync(dataFile, JSON.stringify(store, null, 2));
}

function readUserData(userId) {
  const store = readDataStore();
  return store.users[userId] || structuredClone(emptyAccountData);
}

function requireAccount(req, res, next) {
  const account = readUsers().find(user => user.id === req.params.userId);

  if (!account) {
    return res.status(404).json({ error: 'Account not found.' });
  }

  req.account = account;
  return next();
}

app.use('/api/users/:userId', requireAccount);

app.get('/api/users/:userId/data', (req, res) => {
  return res.json(readUserData(req.params.userId));
});

app.put('/api/users/:userId/data', (req, res) => {
  const { entries, budgets, goals } = req.body || {};
  const dataIsValid = Array.isArray(entries)
    && Array.isArray(budgets)
    && Array.isArray(goals);

  if (!dataIsValid) {
    return res.status(400).json({ error: 'Expected entries, budgets, and goals arrays.' });
  }

  const accountData = { entries, budgets, goals };
  writeUserData(req.params.userId, accountData);
  return res.json(accountData);
});

for (const collectionName of ['entries', 'budgets', 'goals']) {
  const collectionPath = `/api/users/:userId/${collectionName}`;

  app.post(collectionPath, (req, res) => {
    const newItem = req.body;

    if (!newItem || typeof newItem.id !== 'string') {
      return res.status(400).json({ error: 'An item id is required.' });
    }

    const accountData = readUserData(req.params.userId);
    const existingItems = accountData[collectionName];
    accountData[collectionName] = [
      newItem,
      ...existingItems.filter(item => item.id !== newItem.id)
    ];

    writeUserData(req.params.userId, accountData);
    return res.status(201).json(newItem);
  });

  app.put(`${collectionPath}/:id`, (req, res) => {
    const accountData = readUserData(req.params.userId);
    const itemIndex = accountData[collectionName]
      .findIndex(item => item.id === req.params.id);

    if (itemIndex === -1) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const updatedItem = { ...req.body, id: req.params.id };
    accountData[collectionName][itemIndex] = updatedItem;
    writeUserData(req.params.userId, accountData);

    return res.json(updatedItem);
  });

  app.delete(`${collectionPath}/:id`, (req, res) => {
    const accountData = readUserData(req.params.userId);
    accountData[collectionName] = accountData[collectionName]
      .filter(item => item.id !== req.params.id);

    writeUserData(req.params.userId, accountData);
    return res.status(204).end();
  });
}

app.listen(port, () => {
  console.log(`Pocketwise data API listening on http://localhost:${port}`);
});
