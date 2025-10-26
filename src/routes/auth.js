// src/routes/auth.js
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models'); // Seu modelo User
const router = express.Router();

// Variável de ambiente para o segredo do JWT (IMPORTANTE: defina no seu .env)
// Ex: JWT_SECRET=seuSegredoSuperSecretoNaoCompartilhe
const JWT_SECRET = process.env.JWT_SECRET || 'fallbackSecretKey'; // Use um fallback apenas para desenvolvimento

// --- Rota de Registro (POST /api/auth/register) ---
// (Opcional, mas útil para criar usuários iniciais)
router.post('/register', async (req, res) => {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        return res.status(400).json({ error: 'Nome, email e senha são obrigatórios.' });
    }

    try {
        // Verifica se o email já existe
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: 'Este email já está cadastrado.' });
        }

        // O hook beforeSave no modelo User cuidará de hashear a senha
        const newUser = await User.create({
            name,
            email,
            password_hash: password // Passamos a senha em texto plano aqui, o hook hasheia
        });

        // Não retornar a senha hasheada
        const userResponse = {
            user_id: newUser.user_id,
            name: newUser.name,
            email: newUser.email,
            active: newUser.active
            // role: newUser.role
        };

        res.status(201).json({ message: 'Usuário registrado com sucesso!', user: userResponse });

    } catch (error) {
        console.error("Erro no registro:", error);
        if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
        }
        res.status(500).json({ error: 'Erro interno ao registrar usuário.' });
    }
});


// --- Rota de Login (POST /api/auth/login) ---
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Email e senha são obrigatórios.' });
    }

    try {
        const user = await User.findOne({ where: { email } });

        if (!user) {
            return res.status(401).json({ error: 'Email ou senha inválidos.' });
        }

        if (!user.active) {
            return res.status(403).json({ error: 'Usuário inativo. Contate o administrador.' });
        }

        // Compara a senha fornecida com o hash armazenado
        const isMatch = await bcrypt.compare(password, user.password_hash);

        if (!isMatch) {
            return res.status(401).json({ error: 'Email ou senha inválidos.' });
        }

        // Senha correta, gerar token JWT
        const payload = {
            user: {
                id: user.user_id,
                email: user.email,
                name: user.name
                // role: user.role // Inclua o role se estiver usando
            }
        };

        jwt.sign(
            payload,
            JWT_SECRET,
            { expiresIn: '1d' }, // Token expira em 1 dia (ajuste conforme necessário)
            (err, token) => {
                if (err) throw err;
                res.json({
                    success: true,
                    message: 'Login bem-sucedido!',
                    token,
                    user: { // Envia alguns dados do usuário para o frontend
                        user_id: user.user_id,
                        name: user.name,
                        email: user.email,
                        // role: user.role
                    }
                });
            }
        );

    } catch (error) {
        console.error("Erro no login:", error);
        res.status(500).json({ error: 'Erro interno ao tentar fazer login.' });
    }
});

module.exports = router;