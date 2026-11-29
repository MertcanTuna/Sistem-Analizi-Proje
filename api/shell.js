'use strict';

const { sendJson, requireAuth, handleApiError } = require('./_lib/security');
const { buildAppShellForUser } = require('./_lib/templates');

module.exports = async function handler(req, res) {
    try {
        if ((req.method || 'GET').toUpperCase() !== 'GET') {
            return sendJson(res, 405, { error: 'Desteklenmeyen HTTP metodu.' });
        }

        const user = await requireAuth(req, res);
        if (!user) return;

        const { allowedViews, html } = buildAppShellForUser(user);
        return sendJson(res, 200, {
            user,
            allowedViews,
            html
        });
    } catch (err) {
        return handleApiError(res, err);
    }
};
