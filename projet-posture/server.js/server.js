// const express = require('express');
// app.get('/api/movements', (req, res) => {
// db.all('SELECT id, name, description, image FROM movements', [], (err, rows) => {
// if (err) return res.status(500).json({ error: err.message });
// res.json(rows);
// });
// });


// // incr/ajoute performance pour l'utilisateur (ou anonymous si non connecté)
// app.post('/api/performance', (req, res) => {
// const { movement_id } = req.body;
// const userId = req.session.userId || null; // si non connecté, userId null
// if (!movement_id) return res.status(400).json({ error: 'movement_id requis' });


// if (userId) {
// // update or insert
// db.get('SELECT id, count FROM performance WHERE user_id = ? AND movement_id = ?', [userId, movement_id], (err, row) => {
// if (err) return res.status(500).json({ error: err.message });
// if (row) {
// db.run('UPDATE performance SET count = count + 1, last_done = CURRENT_TIMESTAMP WHERE id = ?', [row.id]);
// return res.json({ success: true, count: row.count + 1 });
// } else {
// db.run('INSERT INTO performance (user_id, movement_id, count, last_done) VALUES (?, ?, 1, CURRENT_TIMESTAMP)', [userId, movement_id], function(err) {
// if (err) return res.status(500).json({ error: err.message });
// return res.json({ success: true, count: 1 });
// });
// }
// });
// } else {
// // user anonymous: we return success but don't store per-user
// db.get('SELECT count FROM performance WHERE user_id IS NULL AND movement_id = ?', [movement_id], (err, row) => {
// if (err) return res.status(500).json({ error: err.message });
// if (row) {
// db.run('UPDATE performance SET count = count + 1, last_done = CURRENT_TIMESTAMP WHERE user_id IS NULL AND movement_id = ?', [movement_id]);
// return res.json({ success: true, count: row.count + 1 });
// } else {
// db.run('INSERT INTO performance (user_id, movement_id, count, last_done) VALUES (NULL, ?, 1, CURRENT_TIMESTAMP)', [movement_id], function(err) {
// if (err) return res.status(500).json({ error: err.message });
// return res.json({ success: true, count: 1 });
// });
// }
// });
// }
// });


// // obtenir résumé des performances (pour l'utilisateur connecté)
// app.get('/api/performance', (req, res) => {
// const userId = req.session.userId || null;
// if (!userId) return res.json([]);


// db.all('SELECT p.id, p.movement_id, m.name, p.count, p.last_done FROM performance p JOIN movements m ON m.id = p.movement_id WHERE p.user_id = ?', [userId], (err, rows) => {
// if (err) return res.status(500).json({ error: err.message });
// res.json(rows);
// });
// });


// /* --------------- Petit robot IA (rule-based) --------------- */


// app.post('/api/ask', (req, res) => {
// const { question } = req.body;
// if (!question) return res.status(400).json({ answer: 'Pose une question sur les mouvements ou la posture.' });


// const q = question.toLowerCase();
// if (q.includes('squat')) {
// return res.json({ answer: 'Pour le squat : garde le dos droit, pousse sur les talons, descends jusqu\'à ce que les cuisses soient parallèles.' });
// }
// if (q.includes('pompe') || q.includes('push')) {
// return res.json({ answer: 'Pour les pompes : garde le corps aligné, mains sous les épaules, expire en remontant.' });
// }
// if (q.includes('douleur') || q.includes('mal')) {
// return res.json({ answer: 'Si tu as mal, arrête, vérifie la posture, et consulte un professionnel si la douleur persiste.' });
// }


// // réponse fallback simple
// res.json({ answer: 'Bonne question ! Essaie de demander : "Comment faire un squat ?" ou "Comment éviter les douleurs au dos ?"' });
// });


// const PORT = process.env.PORT || 3000;
// app.listen(PORT, () => console.log('Serveur lancé sur http://localhost:' + PORT));

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const app = express();

// ================ CONFIGURATION ================
const db = new sqlite3.Database('./database.db');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session (pour rester connecté)
app.use(session({
    secret: 'posture-sante-2025-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24h
}));

// Servir les fichiers statiques (HTML, CSS, JS, images)
app.use(express.static(path.join(__dirname, 'projet-posture/public')));

// Rediriger la racine vers index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'projet-posture/public/index.html'));
});

// ================ BASE DE DONNÉES ================
// Création des tables si elles n'existent pas
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        image TEXT
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS performance (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        movement_id INTEGER,
        count INTEGER DEFAULT 0,
        last_done DATETIME,
        FOREIGN KEY (movement_id) REFERENCES movements (id)
    )`);

    // Données de test (mouvements)
    const movements = [
        ['Squat', 'Descends comme si tu t’assois sur une chaise, dos droit, genoux alignés.', 'images/squat.png'],
        ['Pompes', 'Corps droit, mains à largeur d’épaules, descends jusqu’à frôler le sol.', 'images/pompes.png'],
        ['Yoga - Chien tête en bas', 'Excellent pour étirer le dos et renforcer les bras.', 'images/yoga.png']
    ];

    movements.forEach(m => {
        db.get("SELECT id FROM movements WHERE name = ?", [m[0]], (err, row) => {
            if (!row) {
                db.run("INSERT INTO movements (name, description, image) VALUES (?, ?, ?)", m);
            }
        });
    });
});

// ================ AUTHENTIFICATION ================
// Inscription
app.post('/api/register', async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: "Tous les champs sont requis" });

    const hashedPassword = await bcrypt.hash(password, 10);
    db.run("INSERT INTO users (name, email, password) VALUES (?, ?, ?)", [name, email, hashedPassword], function(err) {
        if (err) return res.status(400).json({ error: "Email déjà utilisé" });
        req.session.userId = this.lastID;
        req.session.userName = name;
        res.json({ success: true, message: "Compte créé !" });
    });
});

// Connexion
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, user) => {
        if (err || !user) return res.status(400).json({ error: "Email ou mot de passe incorrect" });
        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(400).json({ error: "Email ou mot de passe incorrect" });

        req.session.userId = user.id;
        req.session.userName = user.name;
        res.json({ success: true, name: user.name });
    });
});

// Déconnexion
app.get('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Vérifier si connecté (pour JS frontend)
app.get('/api/me', (req, res) => {
    if (req.session.userId) {
        res.json({ loggedIn: true, name: req.session.userName });
    } else {
        res.json({ loggedIn: false });
    }
});

// ================ API MOUVEMENTS ================
app.get('/api/movements', (req, res) => {
    db.all('SELECT id, name, description, image FROM movements', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Enregistrer une performance
app.post('/api/performance', (req, res) => {
    const { movement_id } = req.body;
    const userId = req.session.userId || null;

    if (!movement_id) return res.status(400).json({ error: 'movement_id requis' });

    const query = userId
        ? 'SELECT id, count FROM performance WHERE user_id = ? AND movement_id = ?'
        : 'SELECT id, count FROM performance WHERE user_id IS NULL AND movement_id = ?';

    const params = userId ? [userId, movement_id] : [movement_id];

    db.get(query, params, (err, row) => {
        if (err) return res.status(500).json({ error: err.message });

        if (row) {
            db.run('UPDATE performance SET count = count + 1, last_done = CURRENT_TIMESTAMP WHERE id = ?', [row.id]);
            res.json({ success: true, count: row.count + 1 });
        } else {
            const insertQuery = userId
                ? 'INSERT INTO performance (user_id, movement_id, count, last_done) VALUES (?, ?, 1, CURRENT_TIMESTAMP)'
                : 'INSERT INTO performance (user_id, movement_id, count, last_done) VALUES (NULL, ?, 1, CURRENT_TIMESTAMP)';
            const insertParams = userId ? [userId, movement_id] : [movement_id];

            db.run(insertQuery, insertParams, function(err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ success: true, count: 1 });
            });
        }
    });
});

// Récupérer les performances de l'utilisateur connecté
app.get('/api/performance', (req, res) => {
    if (!req.session.userId) return res.json([]);

    db.all(`
        SELECT p.movement_id, m.name, p.count, p.last_done 
        FROM performance p 
        JOIN movements m ON m.id = p.movement_id 
        WHERE p.user_id = ? 
        ORDER BY p.last_done DESC
    `, [req.session.userId], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// ================ ROBOT IA AMÉLIORÉ ================
app.post('/api/ask', (req, res) => {
    const { question } = req.body;
    if (!question) return res.status(400).json({ answer: "Pose-moi une question !" });

    const q = question.toLowerCase().trim();

    const responses = {
        "squat": "Pour un bon squat : pieds largeur d’épaules, dos droit, regarde devant toi, descends comme si tu t’assois sur une chaise invisible. Pousse sur les talons en remontant.",
        "pompe|push": "Pompes parfaites : corps bien droit (planche), mains sous les épaules, descends lentement, expire en remontant. Si c’est trop dur → sur les genoux !",
        "dos|douleur|mal": "Arrête immédiatement si tu as mal ! Vérifie ta posture, échauffe-toi bien, et si la douleur persiste → consulte un kiné ou médecin.",
        "genou|cuisse": "Si les genoux rentrent vers l’intérieur pendant le squat → renforce tes fessiers et ouvre les pieds un peu plus.",
        "respiration": "Inspire en descendant, expire en remontant. Toujours ! Ça protège ton dos.",
        "combien|fois": "Commence par 3 séries de 10-15 répétitions. Augmente progressivement. L’important = la régularité !"
    };

    for (const [key, answer] of Object.entries(responses)) {
        if (new RegExp(key).test(q)) {
            return res.json({ answer });
        }
    }

    res.json({ answer: "Je n’ai pas encore appris cette question… mais essaie : « Comment faire un squat ? » ou « J’ai mal au dos, que faire ? »" });
});

// ================ LANCEMENT SERVEUR ================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
    console.log(`Ouvre ton navigateur → http://localhost:${PORT}`);
});