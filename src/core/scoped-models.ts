/**
 * Tabellerna med en enhets data. Spärren (scope.ts) lägger alltid till enheten på dem.
 * En ny tabell med unitId ska läggas här; ett test kontrollerar att listan stämmer med schemat.
 */
export const SCOPED_MODELS = new Set(["User", "Invitation", "Action", "DocumentArea", "DocumentType", "Document", "DocumentVersion", "Activity", "ActivityCompletion", "Place", "Report", "ReportPhoto", "ReportSettings", "ReportCounter", "Checklist", "CheckRun", "EmailLog", "GuideAnswer", "Risk", "RiskReview", "WorkPolicy", "SafetyRep", "TaskAssignment", "AnnualReview", "FireInfo", "FireDrill", "Staff", "Skill", "StaffSkill", "Supplier", "SupplierCert", "SupplierReview", "Equipment", "EquipmentCheck", "EquipmentRecord", "EquipmentFile", "StoredFile", "RequirementJudgement", "ComplianceSettings", "ManagementReview", "LogPoint", "LogReading", "Dish", "AllergenList", "Delivery", "DeliveryPlace", "CrisisPlan", "CrisisRoutine", "CrisisContact", "AbuseCase", "AbuseCounter", "AbusePlan", "ExcursionSite", "Excursion", "ExcursionSetup", "CompetenceSetup", "IntroRun", "DocumentFile", "DocumentAck", "DocumentSignature", "DocumentReader", "DocumentSettings", "Change", "ChangeCounter", "ReadLink"]);

/**
 * Gemensamma tabeller utan enhet. Koden som läser dem måste själv hålla sig till den inloggades företag.
 * Ändringsloggen (AuditLog) hör till företaget och läses bara genom audit-store.ts.
 */
export const SHARED_MODELS = new Set(["Company", "Unit", "Account", "Session", "LoginFailure", "ErrorEvent", "JobRun", "OwnerNote", "ErasedCompany", "OwnerTwoStep", "OwnerCode", "OwnerPass", "TwoStepSecret", "TwoStepCode", "TrustedDevice", "LoginStep", "AuditLog", "DemoRequest", "CompanyLogo", "ProviderInfo", "ModuleRequest"]);

/** Tabellerna som loggas i ändringsloggen (triggern `audit`). Ett test kontrollerar att triggern finns. */
export const AUDITED_MODELS = new Set(["Company", "Unit", "Account", "User", "Invitation", "Action", "DocumentArea", "DocumentType", "Document", "DocumentVersion", "Activity", "ActivityCompletion", "Place", "Report", "ReportSettings", "Checklist", "CheckRun", "GuideAnswer", "Risk", "RiskReview", "WorkPolicy", "SafetyRep", "TaskAssignment", "AnnualReview", "FireInfo", "FireDrill", "Staff", "Skill", "StaffSkill", "Supplier", "SupplierCert", "SupplierReview", "Equipment", "EquipmentCheck", "EquipmentRecord", "EquipmentFile", "StoredFile", "RequirementJudgement", "ComplianceSettings", "ManagementReview", "LogPoint", "LogReading", "Dish", "AllergenList", "Delivery", "DeliveryPlace", "CrisisPlan", "CrisisRoutine", "CrisisContact", "AbuseCase", "AbusePlan", "ExcursionSite", "Excursion", "ExcursionSetup", "CompetenceSetup", "IntroRun", "DocumentFile", "DocumentAck", "DocumentSignature", "DocumentReader", "DocumentSettings", "Change", "ReadLink"]);
