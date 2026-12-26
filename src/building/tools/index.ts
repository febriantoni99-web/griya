/** Daftar alat dan pembuatan sesi. */
import type { ToolId } from '../../contracts';
import { beamTool, columnTool, curveTool, lotTool, measureTool, railingTool, roofTool, roomTool, slabTool, utilityTool, wallTool } from './draw';
import { deleteTool, eyedropperTool, paintTool, selectTool } from './edit';
import { itemTool, openingTool, stairTool } from './place';
import { Session, type SessionDeps, type Tool } from './session';

const TOOLS: Record<ToolId, (s: Session) => Tool> = {
  select: selectTool, wall: (s) => wallTool(s, 'wall'), partition: (s) => wallTool(s, 'partition'), fence: (s) => wallTool(s, 'fence'), 'wall-curve': curveTool, room: roomTool,
  floor: (s) => slabTool(s, 'floor'), foundation: (s) => slabTool(s, 'foundation'), ceiling: (s) => slabTool(s, 'ceiling'), void: (s) => slabTool(s, 'void'),
  deck: (s) => slabTool(s, 'deck'), path: (s) => slabTool(s, 'path'), lawn: (s) => slabTool(s, 'lawn'), pool: (s) => slabTool(s, 'pool'),
  roof: roofTool, stair: stairTool, railing: railingTool, column: columnTool, beam: beamTool, opening: openingTool, item: itemTool,
  paint: paintTool, eyedropper: eyedropperTool, utility: utilityTool, measure: measureTool, delete: deleteTool, lot: lotTool,
};

export function createSession(deps: SessionDeps): Session {
  const s = new Session(deps);
  s.factory = (id) => TOOLS[id](s);
  s.tool = s.factory('select');
  return s;
}
