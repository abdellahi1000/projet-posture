// const express = require("express");
// const cors = require("cors");
// const jwt = require("jsonwebtoken");
// const mysql = require("mysql2");
// const bcrypt = require("bcrypt");

// const app = express();
// app.use(express.json());
// app.use(cors());

// const db = mysql.createConnection({
//     host: "localhost",
//     user: "root",
//     password: "",
//     database: "fitness_app"
// });

// // REGISTER
// app.post("/register", async (req, res) => {
//     const { name, email, password } = req.body;

//     const hash = await bcrypt.hash(password, 10);

//     db.query(
//         "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
//         [name, email, hash],
//         () => res.json({ message: "Compte créé avec succès !" })
//     );
// });

// // LOGIN
// app.post("/login", (req, res) => {
//     const { email, password } = req.body;

//     db.query("SELECT * FROM users WHERE email = ?", [email], async (err, users) => {
//         if (users.length === 0) return res.json({ message: "Email incorrect" });

//         const user = users[0];
//         const ok = await bcrypt.compare(password, user.password);

//         if (!ok) return res.json({ message: "Mot de passe incorrect" });

//         const token = jwt.sign({ id: user.id }, "SECRET_KEY");
//         res.json({ message: "Connecté !", token });
//     });
// });

// app.listen(3000, () => console.log("API running on port 3000"));



const express = require("express");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const mysql = require("mysql2");
const bcrypt = require("bcrypt");
const path = require("path");

const app = express();

// Middleware
app.use(express.json());
app.use(cors({
    origin: "http://localhost:3000",
    credentials: true
}));

// Servir les fichiers statiques (HTML, CSS, JS, images)
app.use(express.static(path.join(__dirname, "projet-posture/public")));

// Connexion MySQL
const db = mysql.createConnection({
    host: "localhost",
    user: "root",
    password: "",        // Change si tu as un mot de passe
    database: "fitness_app"
});

db.connect(err => {
    if (err) {
        console.error("Erreur connexion MySQL :", err);
        process.exit(1);
    }
    console.log("Connecté à MySQL - Base: fitness_app");
});

// Clé secrète JWT (à mettre dans .env en prod)
const JWT_SECRET = "posture-sante-super-secret-2025";

// Middleware pour vérifier le token
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) return res.status(401).json({ error: "Accès refusé" });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: "Token invalide" });
        req.user = user; // { id: 5 }
        next();
    });
};

// ==================== ROUTES PUBLIQUES ====================

// Page d'accueil
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "projet-posture/public/index.html"));
});

// Inscription
app.post("/api/register", async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ error: "Tous les champs sont requis" });
    }

    const hash = await bcrypt.hash(password, 10);

    db.query(
        "INSERT INTO users (name, email, password) VALUES (?, ?, ?)",
        [name, email, hash],
        (err, result) => {
            if (err) {
                if (err.code === "ER_DUP_ENTRY") {
                    return res.status(400).json({ error: "Cet email est déjà utilisé" });
                }
                return res.status(500).json({ error: "Erreur serveur" });
            }
            res.json({ success: true, message: "Compte créé avec succès !" });
        }
    );
});

// Connexion
app.post("/api/login", (req, res) => {
    const { email, password } = req.body;

    db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
        if (err || results.length === 0) {
            return res.status(400).json({ error: "Email ou mot de passe incorrect" });
        }

        const user = results[0];
        const match = await bcrypt.compare(password, user.password);

        if (!match) {
            return res.status(400).json({ error: "Email ou mot de passe incorrect" });
        }

        const token = jwt.sign({ id: user.id, name: user.name }, JWT_SECRET, { expiresIn: "7d" });
        res.json({
            success: true,
            message: "Connexion réussie !",
            token,
            user: { id: user.id, name: user.name }
        });
    });
});

// ==================== ROUTES PROTÉGÉES ====================

// Récupérer tous les mouvements
app.get("/api/movements", (req, res) => {
    db.query("SELECT id, name, description, image FROM movements", (err, rows) => {
        if (err) return res.status(500).json({ error: "Erreur base de données" });
        res.json(rows);
    });
});

// Enregistrer une performance
app.post("/api/performance", authenticateToken, (req, res) => {
    const { movement_id } = req.body;
    const user_id = req.user.id;

    if (!movement_id) return res.status(400).json({ error: "movement_id requis" });

    // Cherche si déjà existant
    db.query(
        "SELECT * FROM performance WHERE user_id = ? AND movement_id = ?",
        [user_id, movement_id],
        (err, results) => {
            if (results.length > 0) {
                // Mise à jour
                db.query(
                    "UPDATE performance SET count = count + 1, last_done = NOW() WHERE user_id = ? AND movement_id = ?",
                    [user_id, movement_id]
                );
                res.json({ success: true, message: "Performance mise à jour" });
            } else {
                // Création
                db.query(
                    "INSERT INTO performance (user_id, movement_id, count, last_done) VALUES (?, ?, 1, NOW())",
                    [user_id, movement_id]
                );
                res.json({ success: true, message: "Première performance enregistrée !" });
            }
        }
    );
});

// Récupérer les stats de l'utilisateur
app.get("/api/performance", authenticateToken, (req, res) => {
    const user_id = req.user.id;

    db.query(`
        SELECT m.name, p.count, p.last_done 
        FROM performance p 
        JOIN movements m ON p.movement_id = m.id 
        WHERE p.user_id = ? 
        ORDER BY p.last_done DESC
    `, [user_id], (err, rows) => {
        if (err) return res.status(500).json({ error: "Erreur" });
        res.json(rows);
    });
});

// Robot IA simple (améliorable plus tard)
app.post("/api/ask", authenticateToken, (req, res) => {
    const { question } = req.body;
    const q = question.toLowerCase();

    if (q.includes("squat")) {
        return res.json({ answer: "Garde le dos droit, regarde devant, descends comme si tu t’assois sur une chaise invisible. Pousse sur les talons en remontant !" });
    }
    if (q.includes("pompe") || q.includes("push")) {
        return res.json({ answer: "Corps bien droit (comme une planche), mains sous les épaules, descends lentement, expire en remontant." });
    }
    if (q.includes("douleur") || q.includes("mal")) {
        return res.json({ answer: "Arrête tout de suite si tu as mal ! Vérifie ta posture et échauffe-toi bien. Si ça persiste → consulte un kiné." });
    }

    res.json({ answer: "Bonne question ! Demande-moi : 'Comment faire un squat parfait ?' ou 'J’ai mal au dos, que faire ?'" });
});

// ==================== LANCEMENT ====================
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Serveur démarré : http://localhost:${PORT}`);
    console.log(`Ouvre ton navigateur et va sur http://localhost:${PORT}`);
});
