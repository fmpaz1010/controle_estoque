// src/middleware/authMiddleware.js
const jwt = require('jsonwebtoken');

// É CRUCIAL que este segredo seja EXATAMENTE O MESMO usado para ASSINAR o token na rota de login
// E que ele seja carregado de forma segura (variáveis de ambiente).
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    // Isso é um erro crítico de configuração. O servidor não deve rodar sem um segredo JWT.
    console.error("FATAL ERROR: JWT_SECRET não está definido nas variáveis de ambiente.");
    // Em um cenário real, você poderia querer que o processo terminasse aqui
    // ou lançar um erro que impeça o servidor de iniciar corretamente.
    // Para este exemplo, vamos permitir que continue, mas com um aviso severo.
    // throw new Error("FATAL ERROR: JWT_SECRET is not defined.");
}

module.exports = function(req, res, next) {
    // Pega o token do header Authorization
    const authHeader = req.header('Authorization');

    // Verifica se o header Authorization existe
    if (!authHeader) {
        // Nenhuma credencial de autenticação fornecida
        return res.status(401).json({ error: 'Acesso negado. Nenhum token fornecido.' });
    }

    // O token geralmente vem no formato "Bearer <token>"
    // Precisamos separar a parte "Bearer" do token em si.
    const tokenParts = authHeader.split(' ');

    if (tokenParts.length !== 2 || tokenParts[0].toLowerCase() !== 'bearer') {
        // Formato do token inválido
        return res.status(401).json({ error: 'Token mal formatado ou inválido.' });
    }

    const token = tokenParts[1];

    if (!token) {
        // Caso estranho onde "Bearer " foi enviado, mas sem o token.
        return res.status(401).json({ error: 'Acesso negado. Token não encontrado após "Bearer".' });
    }

    try {
        // Verifica o token usando o segredo
        // Se o JWT_SECRET não estiver definido, jwt.verify vai falhar.
        if (!JWT_SECRET) {
            console.error("authMiddleware: JWT_SECRET não está configurado. Impossível verificar o token.");
            return res.status(500).json({ error: "Erro de configuração do servidor: Chave de autenticação não definida."});
        }

        const decoded = jwt.verify(token, JWT_SECRET);

        // Adiciona o payload decodificado (que contém o objeto 'user') ao objeto req
        // para que as rotas protegidas possam acessá-lo e saber quem é o usuário autenticado.
        req.user = decoded.user; // `decoded.user` deve corresponder ao payload que você definiu ao criar o token

        next(); // Passa para a próxima função/middleware na cadeia de requisição
    } catch (err) {
        console.error("Erro na verificação do token:", err.message);
        if (err.name === 'TokenExpiredError') {
            return res.status(401).json({ error: 'Token expirado. Faça login novamente.' });
        }
        if (err.name === 'JsonWebTokenError') {
            // Isso pode acontecer por várias razões: token malformado, assinatura inválida, etc.
            return res.status(401).json({ error: 'Token inválido.' });
        }
        // Outros erros
        res.status(401).json({ error: 'Falha na autenticação do token.' });
    }
};