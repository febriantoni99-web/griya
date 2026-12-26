/** Jembatan ke perhitungan rumah (skor, listrik, air) agar simulasi dapat diuji tanpa keduanya. */
import type { HouseDoc, Id, SimState } from '../contracts';
import { houseScores } from '../building/cost';
import { detectRooms } from '../building/rooms';
import { simulateUtilities } from '../building/utilities';
import type { Lib } from './world';

export interface HouseStatus {
  scores: SimState['house'];
  wattsMax: number;
  /** beban melebihi daya: MCB turun */
  tripped?: boolean;
  powered: ReadonlySet<Id>; watered: ReadonlySet<Id>; drained: ReadonlySet<Id>;
}
export type Inspect = (doc: HouseDoc, lib: Lib) => HouseStatus;

export const inspectHouse: Inspect = (doc, lib) => {
  const { value, comfort, beauty, function: fn } = houseScores(doc, lib, detectRooms(doc, lib));
  const u = simulateUtilities(doc, lib);
  return {
    scores: { value, comfort, beauty, function: fn }, wattsMax: u.wattsMax,
    tripped: u.issues.some((i) => i.code === 'power-overload'),
    powered: u.poweredItems, watered: u.wateredItems, drained: u.drainedItems,
  };
};
