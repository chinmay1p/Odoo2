import express from 'express';
import { getPrisma } from '../utils/db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

// Get notifications for current user
router.get('/', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      take: 50, // Limit to last 50 notifications
      include: {
        project: { select: { id: true, title: true } },
        task: { select: { id: true, title: true } }
      }
    });
    res.json({ notifications });
  } catch (error) {
    console.error('Failed to fetch notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

// Mark notification as read
router.patch('/:id/read', async (req, res) => {
  try {
    const prisma = await getPrisma();
    const notification = await prisma.notification.update({
      where: {
        id: req.params.id,
        userId: req.user.id // Ensure user owns this notification
      },
      data: { read: true }
    });
    res.json({ notification });
  } catch (error) {
    console.error('Failed to mark notification as read:', error);
    res.status(404).json({ error: 'Notification not found' });
  }
});

// Mark all notifications as read
router.post('/read-all', async (req, res) => {
  try {
    const prisma = await getPrisma();
    await prisma.notification.updateMany({
      where: {
        userId: req.user.id,
        read: false
      },
      data: { read: true }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to mark all notifications as read:', error);
    res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
});

// Delete notification
router.delete('/:id', async (req, res) => {
  try {
    const prisma = await getPrisma();
    await prisma.notification.delete({
      where: {
        id: req.params.id,
        userId: req.user.id // Ensure user owns this notification
      }
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Failed to delete notification:', error);
    res.status(404).json({ error: 'Notification not found' });
  }
});

export default router;
