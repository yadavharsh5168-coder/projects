const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../middleware/errorHandler');

function createTenantRoutes(tenantController, analyticsController, shareController) {
  const router = express.Router();
  router.use(requireAuth);

  router.post('/', asyncHandler(tenantController.createTenant));
  router.get('/', asyncHandler(tenantController.listTenants));
  router.post('/join', asyncHandler(tenantController.joinTenant));

  router.get('/:id', asyncHandler(tenantController.getTenant));
  router.patch('/:id', asyncHandler(tenantController.updateTenant));
  router.delete('/:id', asyncHandler(tenantController.deleteTenant));

  router.get('/:id/members', asyncHandler(tenantController.listMembers));
  router.delete('/:id/members/:userId', asyncHandler(tenantController.removeMember));
  router.patch('/:id/members/:userId', asyncHandler(tenantController.updateMemberRole));

  router.get('/:id/invitations', asyncHandler(tenantController.listInvitations));
  router.post('/:id/invitations', asyncHandler(tenantController.createInvitation));
  router.delete('/:id/invitations/:inviteId', asyncHandler(tenantController.revokeInvitation));

  router.get('/:id/usage', asyncHandler(analyticsController.getUsage));
  router.get('/:id/activity', asyncHandler(analyticsController.getActivity));
  router.get('/:id/analytics', asyncHandler(analyticsController.getAnalytics));
  router.get('/:id/shares', asyncHandler(shareController.listTenantShares));

  return router;
}

module.exports = { createTenantRoutes };
