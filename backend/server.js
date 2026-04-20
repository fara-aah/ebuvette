const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = 8080;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.post('/api/questionnaire', (req, res) => {
  const data = req.body;
  
  const stmt = db.prepare(`
    INSERT INTO questionnaire_reponses (
      q1_frequence, q2_qualite_globale, q3_variete, q4_gout, q5_fraicheur,
      q6_proprete_salle, q7_proprete_ustensiles, q8_rapidite, q9_accueil,
      q10_prix, q11_horaires, q12_ambiance, q13_proprete_sanitaires,
      q14_commentaires, q15_ameliorations, rating_moyen
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  stmt.run(
    data.q1 || null, data.q2 || null, data.q3 || null, data.q4 || null, data.q5 || null,
    data.q6 || null, data.q7 || null, data.q8 || null, data.q9 || null,
    data.q10 || null, data.q11 || null, data.q12 || null, data.q13 || null,
    data.q14 || null, data.q15 || null, data.rating_moyen || null,
    function(err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ error: 'Erreur' });
      }
      res.status(201).json({ success: true, id: this.lastID });
    }
  );
  stmt.finalize();
});

app.get('/api/stats', (req, res) => {
  db.get(`
    SELECT 
      COUNT(*) as total,
      AVG(q2_qualite_globale) as qualite,
      AVG(rating_moyen) as generale
    FROM questionnaire_reponses
  `, (err, row) => {
    if (err) return res.status(500).json({ error: 'Erreur' });
    res.json(row || {});
  });
});

app.get('/api/responses', (req, res) => {
  db.all(`
    SELECT * FROM questionnaire_reponses 
    ORDER BY created_at DESC 
    LIMIT 100
  `, (err, rows) => {
    if (err) return res.status(500).json({ error: 'Erreur' });
    res.json(rows);
  });
});

app.listen(PORT, () => {
  console.log('\n========================================');
  console.log('✅ Serveur eBuvette démarré !');
  console.log('========================================');
  console.log(`🌐 Interface: http://localhost:${PORT}`);
  console.log(`📊 API stats: http://localhost:${PORT}/api/stats`);
  console.log(`📋 Réponses: http://localhost:${PORT}/api/responses`);
  console.log('========================================\n');
});
