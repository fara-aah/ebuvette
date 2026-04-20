const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, '../database/ebuvette.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS questionnaire_reponses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      q1_frequence INTEGER,
      q2_qualite_globale INTEGER,
      q3_variete INTEGER,
      q4_gout INTEGER,
      q5_fraicheur INTEGER,
      q6_proprete_salle INTEGER,
      q7_proprete_ustensiles INTEGER,
      q8_rapidite INTEGER,
      q9_accueil INTEGER,
      q10_prix INTEGER,
      q11_horaires INTEGER,
      q12_ambiance INTEGER,
      q13_proprete_sanitaires INTEGER,
      q14_commentaires TEXT,
      q15_ameliorations TEXT,
      rating_moyen REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  console.log('Base de donnees initialisee');
});

module.exports = db;