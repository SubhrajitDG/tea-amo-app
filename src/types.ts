export type Ing={n:string;q:number|null;u:string|null;s:boolean;v:string|null;t:string|null};
export type Step={t:string;v:string|null};
export type Recipe={photo?:string|null;out?:boolean;upd?:string;chg?:string|null;id:string;cat:string;name:string;serve:string;variants:string[]|null;notes:string|null;ings:Ing[];steps:Step[]};
export type Cat={name:string;recipes:Recipe[]};
