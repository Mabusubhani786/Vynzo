export interface IRole {
  id?: number;
  app_name: string;
  code: string;
  name: string;
  scope: "workspace" | "project" | "team";
  description?: string;
  is_system: boolean;
  is_active: boolean;
  created_by: string;
  updated_by: string;
  created_date?: Date;
  updated_date?: Date;
}

export interface RoleRef {
  _id: import("mongoose").Types.ObjectId;
  code: string;
  name: string;
}
