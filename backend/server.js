const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');
 
const app = express();
const PORT = 8080;
 
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));
 
// ═══════════════════════════════════════════════════════
// LABELS DES QUESTIONS (pour l'export CSV)
// ═══════════════════════════════════════════════════════
const QUESTIONS = {
  q1_frequence:           'À quelle fréquence visitez-vous la cantine ?',
  q2_qualite_globale:     'Qualité globale des repas',
  q3_variete:             'Variété des menus proposés',
  q4_gout:                'Qualité gustative des plats',
  q5_fraicheur:           'Fraîcheur des ingrédients',
  q6_proprete_salle:      'Propreté de la salle',
  q7_proprete_ustensiles: 'Propreté des ustensiles et vaisselle',
  q8_rapidite:            'Rapidité du service',
  q9_accueil:             'Accueil du personnel',
  q10_prix:               'Rapport qualité-prix',
  q11_horaires:           "Horaires d'ouverture",
  q12_ambiance:           'Ambiance générale',
  q13_proprete_sanitaires:'Propreté des sanitaires',
  q14_commentaires:       'Commentaires libres',
  q15_ameliorations:      'Améliorations prioritaires',
};
 
const Q1_OPTIONS = {
  1: "Rarement (moins d'1 fois/semaine)",
  2: '1 à 2 fois par semaine',
  3: '3 à 4 fois par semaine',
  4: 'Tous les jours',
};
 
const RATING_LABELS = {
  1: 'Très mauvais / Très sale / Très lent',
  2: 'Mauvais / Sale / Lent',
  3: 'Moyen / Correct',
  4: 'Bon / Propre / Rapide',
  5: 'Excellent / Très propre / Très rapide',
};
 
function formatValue(col, val) {
  if (val === null || val === undefined) return '';
  if (col === 'q1_frequence') return Q1_OPTIONS[val] || val;
  if (col.startsWith('q') && !['q14_commentaires','q15_ameliorations'].includes(col)) {
    return `${val}/5 - ${RATING_LABELS[val] || val}`;
  }
  return val;
}
 
// ═══════════════════════════════════════════════════════
// ROUTES PUBLIQUES (Interface Client)
// ═══════════════════════════════════════════════════════
 
// Soumettre un questionnaire complet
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
        return res.status(500).json({ success: false, error: 'Erreur serveur' });
      }
      res.status(201).json({ success: true, id: this.lastID });
    }
  );
  stmt.finalize();
});
 
// Soumettre un avis rapide
app.post('/api/avis', (req, res) => {
  const { note, categorie, commentaire } = req.body;
 
  if (!note || note < 1 || note > 5) {
    return res.status(422).json({ success: false, message: 'Note invalide (1-5 requis)' });
  }
 
  db.run(
    `INSERT INTO avis (note, categorie, commentaire, statut) VALUES (?, ?, ?, 'nouveau')`,
    [note, categorie || 'Service', commentaire || null],
    function(err) {
      if (err) return res.status(500).json({ success: false });
      res.status(201).json({ success: true, id: this.lastID });
    }
  );
});
 
// Récupérer les 5 derniers avis (public)
app.get('/api/avis/recent', (req, res) => {
  db.all(
    `SELECT id, note, categorie, commentaire, created_at FROM avis ORDER BY created_at DESC LIMIT 5`,
    (err, rows) => {
      if (err) return res.status(500).json({ success: false });
      res.json({ success: true, data: rows });
    }
  );
});
 
// ═══════════════════════════════════════════════════════
// ROUTES ADMIN
// ═══════════════════════════════════════════════════════
 
// Middleware simple auth (token dans header)
const ADMIN_TOKEN = 'ebuvette-admin-2025';
 
function adminAuth(req, res, next) {
  const auth = req.headers['authorization'];
  if (auth === `Bearer ${ADMIN_TOKEN}`) return next();
  res.status(401).json({ success: false, message: 'Non autorisé' });
}
 
// Login admin
app.post('/api/admin/login', (req, res) => {
  const { email, password } = req.body;
  if (email === 'admin@ebuvette.ma' && password === 'admin123') {
    res.json({ success: true, token: ADMIN_TOKEN, admin: { name: 'Administrateur', email } });
  } else {
    res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect.' });
  }
});
 
// Statistiques globales
app.get('/api/admin/stats', adminAuth, (req, res) => {
  db.get(`
    SELECT
      COUNT(*) as total,
      AVG(q2_qualite_globale) as qualite,
      AVG(rating_moyen) as moyenne_generale,
      AVG(q6_proprete_salle) as proprete,
      AVG(q8_rapidite) as rapidite,
      AVG(q9_accueil) as accueil
    FROM questionnaire_reponses
  `, (err, stats) => {
    if (err) return res.status(500).json({ success: false });
 
    // Répartition par note
    db.all(`
      SELECT ROUND(rating_moyen) as note, COUNT(*) as total
      FROM questionnaire_reponses
      WHERE rating_moyen IS NOT NULL
      GROUP BY ROUND(rating_moyen)
      ORDER BY note
    `, (err2, parNote) => {
 
      // Évolution mensuelle
      db.all(`
        SELECT strftime('%Y-%m', created_at) as mois, COUNT(*) as total, AVG(rating_moyen) as moyenne
        FROM questionnaire_reponses
        GROUP BY mois
        ORDER BY mois DESC
        LIMIT 6
      `, (err3, parMois) => {
 
        res.json({
          success: true,
          data: {
            total: stats.total || 0,
            moyenne: stats.moyenne_generale ? parseFloat(stats.moyenne_generale).toFixed(2) : 0,
            qualite: stats.qualite ? parseFloat(stats.qualite).toFixed(2) : 0,
            proprete: stats.proprete ? parseFloat(stats.proprete).toFixed(2) : 0,
            rapidite: stats.rapidite ? parseFloat(stats.rapidite).toFixed(2) : 0,
            accueil: stats.accueil ? parseFloat(stats.accueil).toFixed(2) : 0,
            par_note: parNote || [],
            par_mois: (parMois || []).reverse(),
          }
        });
      });
    });
  });
});
 
// Liste des réponses avec pagination et filtres
app.get('/api/admin/reponses', adminAuth, (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = 15;
  const offset = (page - 1) * limit;
  const search = req.query.search || '';
 
  let where = '';
  let params = [];
  if (search) {
    where = `WHERE q14_commentaires LIKE ? OR q15_ameliorations LIKE ?`;
    params = [`%${search}%`, `%${search}%`];
  }
 
  db.get(`SELECT COUNT(*) as total FROM questionnaire_reponses ${where}`, params, (err, count) => {
    db.all(
      `SELECT * FROM questionnaire_reponses ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
      (err2, rows) => {
        if (err2) return res.status(500).json({ success: false });
        res.json({
          success: true,
          data: rows,
          total: count.total,
          page,
          pages: Math.ceil(count.total / limit)
        });
      }
    );
  });
});
 
// Supprimer une réponse
app.delete('/api/admin/reponses/:id', adminAuth, (req, res) => {
  db.run(`DELETE FROM questionnaire_reponses WHERE id = ?`, [req.params.id], function(err) {
    if (err) return res.status(500).json({ success: false });
    res.json({ success: true, message: 'Réponse supprimée.' });
  });
});
 
// ═══════════════════════════════════════════════════════
// EXPORT CSV COMPLET (questions + réponses)
// ═══════════════════════════════════════════════════════
app.get('/api/admin/export', adminAuth, (req, res) => {
  db.all(`SELECT * FROM questionnaire_reponses ORDER BY created_at DESC`, (err, rows) => {
    if (err) return res.status(500).json({ success: false });
 
    const cols = Object.keys(QUESTIONS);
 
    // En-têtes : ID, Date, puis chaque question, puis Moyenne
    const headers = [
      'ID',
      'Date',
      ...cols.map(c => QUESTIONS[c]),
      'Note moyenne',
    ];
 
    const csvRows = rows.map(row => {
      return [
        row.id,
        new Date(row.created_at).toLocaleDateString('fr-FR'),
        ...cols.map(c => {
          const val = row[c];
          return `"${formatValue(c, val)}"`;
        }),
        row.rating_moyen ? parseFloat(row.rating_moyen).toFixed(2) : '',
      ].join(';');
    });
 
    const csv = '\uFEFF' + [headers.join(';'), ...csvRows].join('\n');
 
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ebuvette_questionnaires_${Date.now()}.csv"`);
    res.send(csv);
  });
});
 
// ═══════════════════════════════════════════════════════
// INIT TABLE AVIS (si elle n'existe pas)
// ═══════════════════════════════════════════════════════
db.run(`
  CREATE TABLE IF NOT EXISTS avis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    note INTEGER NOT NULL,
    categorie TEXT DEFAULT 'Service',
    commentaire TEXT,
    statut TEXT DEFAULT 'nouveau',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);
 
// ═══════════════════════════════════════════════════════
// START
// ═══════════════════════════════════════════════════════
app.listen(PORT, () => {
  console.log('\n========================================');
  console.log('   ✅  Serveur eBuvette démarré !');
  console.log('========================================');
  console.log(`   🌐  App    : http://localhost:${PORT}`);
  console.log(`   📊  Stats  : http://localhost:${PORT}/api/admin/stats`);
  console.log(`   📋  Export : http://localhost:${PORT}/api/admin/export`);
  console.log('========================================\n');
});