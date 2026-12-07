import { describe,expect,it } from "vitest";
import { getRequiredTransition,phaseForDirection } from "../src/domain/safety-rules";
import { scoreCandidate } from "../src/domain/scheduler";

describe("signal safety rules",()=>{
  it("never permits a direct green-to-opposite-green transition",()=>{
    expect(getRequiredTransition("NORTH_SOUTH_GREEN","EAST_WEST_GREEN")).toEqual(["YELLOW","ALL_RED","EAST_WEST_GREEN"]);
  });
  it("uses the mandatory clearance when moving to all red",()=>{
    expect(getRequiredTransition("EAST_WEST_GREEN","ALL_RED")).toEqual(["YELLOW","ALL_RED"]);
  });
  it("maps opposing directions to a shared phase",()=>{
    expect(phaseForDirection("NORTH")).toBe("NORTH_SOUTH_GREEN");
    expect(phaseForDirection("WEST")).toBe("EAST_WEST_GREEN");
  });
});
describe("scheduler",()=>{
  it("prioritizes emergency vehicles",()=>{
    const now=new Date();
    const emergency=scoreCandidate({direction:"EAST",vehicleType:"EMERGENCY",count:1,lastArrivalAt:now,lastServedAt:null},now);
    const truck=scoreCandidate({direction:"NORTH",vehicleType:"TRUCK",count:5,lastArrivalAt:now,lastServedAt:null},now);
    expect(emergency).toBeGreaterThan(truck);
  });
});
