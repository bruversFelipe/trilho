import { Router } from 'express';
import { getCalendar, saveCalendar, removeCalendar, syncCalendar } from '../controllers/calendarController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', asyncHandler(getCalendar));
router.put('/', asyncHandler(saveCalendar));
router.delete('/', asyncHandler(removeCalendar));
router.post('/sync', asyncHandler(syncCalendar));

export default router;
