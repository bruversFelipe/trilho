import { Router } from 'express';
import { getCalendar, saveCalendar, removeCalendar, syncCalendar } from '../controllers/calendarController.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get('/', asyncHandler(getCalendar));
router.put('/:provider', asyncHandler(saveCalendar));
router.delete('/:provider', asyncHandler(removeCalendar));
router.post('/sync', asyncHandler(syncCalendar));

export default router;
