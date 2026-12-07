export interface Queue {id:string;direction:string;vehicleType:string;count:number}
export interface Junction {id:string;name:string;activeMode:string;activePhase:string;desiredState:string;actualState:string;controllerStatus:string;manualExpiresAt:string|null;queues:Queue[]}
export interface Audit {id:string;eventType:string;direction:string|null;mode:string|null;details:string;createdAt:string}
