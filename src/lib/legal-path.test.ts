import { describe, expect, it } from "vitest";
import { levelReached, nextNoticeDue, strikeOffSuggested } from "./legal-path";
const settings={notice1_days:3,notice2_days:6,notice3_days:10,strike_off_days:15};
describe("Algerian absence thresholds",()=>{
 it("reaches first notice at 3 unjustified days, not 2",()=>{expect(levelReached(2,settings)).toBe(0);expect(levelReached(3,settings)).toBe(1);});
 it("reaches second notice at 6 days, not 5",()=>{expect(levelReached(5,settings)).toBe(1);expect(levelReached(6,settings)).toBe(2);});
 it("reaches third notice at 10 days, not 9",()=>{expect(levelReached(9,settings)).toBe(2);expect(levelReached(10,settings)).toBe(3);});
 it("15 days only suggests strike-off after the third notice; never implies deletion",()=>{expect(strikeOffSuggested(14,3,settings)).toBe(false);expect(strikeOffSuggested(15,2,settings)).toBe(false);expect(strikeOffSuggested(15,3,settings)).toBe(true);});
 it("does not skip undelivered notices or issue a fourth notice",()=>{expect(nextNoticeDue(15,0,settings)).toBe(1);expect(nextNoticeDue(15,3,settings)).toBe(0);});
});
