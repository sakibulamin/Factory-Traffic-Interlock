export type Direction = "NORTH" | "SOUTH" | "EAST" | "WEST";
export type VehicleType = "EMERGENCY" | "TRUCK" | "FORKLIFT" | "EMPLOYEE_VEHICLE";
export type SignalState = "NORTH_SOUTH_GREEN" | "EAST_WEST_GREEN" | "YELLOW" | "ALL_RED";
export type JunctionMode = "AUTOMATIC" | "MANUAL" | "EMERGENCY" | "DEGRADED";
export const DIRECTIONS: Direction[] = ["NORTH", "SOUTH", "EAST", "WEST"];
export const VEHICLE_PRIORITY: Record<VehicleType, number> = { EMERGENCY: 1000, TRUCK: 30, FORKLIFT: 20, EMPLOYEE_VEHICLE: 10 };
