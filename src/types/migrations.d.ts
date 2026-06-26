// Drizzle's generated migrations bundle (drizzle/migrations.js) imports .sql
// files inlined by babel. Give tsc a shape for both.
declare module "*.sql" {
  const content: string;
  export default content;
}

declare module "*drizzle/migrations" {
  // Shape is drizzle-kit's MigrationConfig; `any` avoids re-stating it here.
  const migrations: any;
  export default migrations;
}
