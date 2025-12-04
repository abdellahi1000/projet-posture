const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, 'posture.db');


const db = new sqlite3.Database(dbPath, (err) => {
if (err) return console.error('Erreur ouverture DB', err.message);
console.log('SQLite DB ouvert:', dbPath);
});


module.exports = db;