import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const questionnaire = {
  sections: [
    {
      id: "eligibility",
      title: "Eligibility",
      fields: [
        {
          id: "affiliationType",
          label: "Affiliation type",
          type: "select",
          required: true,
          options: ["student", "faculty", "staff"]
        },
        {
          id: "department",
          label: "Department or college",
          type: "text",
          required: true
        },
        {
          id: "universityId",
          label: "University ID",
          type: "text",
          required: true
        }
      ]
    },
    {
      id: "project",
      title: "Innovation or startup details",
      fields: [
        {
          id: "projectTitle",
          label: "Project, invention, or startup title",
          type: "text",
          required: true
        },
        {
          id: "summary",
          label: "Short summary",
          type: "textarea",
          required: true
        },
        {
          id: "contributors",
          label: "Contributors",
          type: "textarea",
          required: true
        },
        {
          id: "usesUniversityResources",
          label: "Uses university resources",
          type: "boolean",
          required: true
        },
        {
          id: "externalFunding",
          label: "External funding or sponsor involved",
          type: "boolean",
          required: true
        },
        {
          id: "confidentialInformation",
          label: "Contains confidential or unpublished information",
          type: "boolean",
          required: true
        }
      ]
    },
    {
      id: "commercialization",
      title: "Commercialization",
      fields: [
        {
          id: "intendedOutcome",
          label: "Intended outcome",
          type: "select",
          required: true,
          options: ["startup", "patent_support", "license_discussion", "internal_record"]
        },
        {
          id: "targetJurisdiction",
          label: "Target jurisdiction",
          type: "select",
          required: true,
          options: ["UAE", "US", "other"]
        }
      ]
    }
  ]
};

const template = {
  title: "University-Innovator Understanding Contract",
  introduction:
    "This draft records the current understanding between the innovator and the Ajman University Innovation Center for the project described below.",
  sections: [
    {
      heading: "Parties",
      body:
        "This draft is prepared for {{userName}} ({{userRole}}), affiliated with {{department}} under university ID {{universityId}}."
    },
    {
      heading: "Project",
      body: "{{projectTitle}}: {{summary}}"
    },
    {
      heading: "Contributors",
      body: "{{contributors}}"
    },
    {
      heading: "University Resources",
      body: "University resource use disclosed: {{usesUniversityResources}}."
    },
    {
      heading: "Commercial Intent",
      body: "Intended outcome: {{intendedOutcome}}. Target jurisdiction: {{targetJurisdiction}}."
    },
    {
      heading: "Review Notes",
      body: "This is a phase 1 system-generated draft for AUIC office review and is not a signed agreement."
    }
  ]
};

async function main() {
  const passwordHash = await bcrypt.hash("Password123!", 12);

  await prisma.user.upsert({
    where: { email: "admin@auic.test" },
    update: {},
    create: {
      name: "Innovation Center Admin",
      email: "admin@auic.test",
      passwordHash,
      role: "innovation_center_admin"
    }
  });

  await prisma.documentResource.upsert({
    where: { slug: "university-innovator-understanding-contract" },
    update: {
      questionnaire,
      template,
      status: "active",
      version: "1.0.0"
    },
    create: {
      slug: "university-innovator-understanding-contract",
      title: "University-Innovator Understanding Contract",
      category: "University Relationship",
      type: "generator",
      jurisdictions: ["UAE", "US", "other"],
      intendedRoles: ["inventor", "founder"],
      description:
        "Guided phase 1 generator for documenting the relationship between AUIC and an inventor or founder before office review.",
      limitations:
        "Generated drafts are not legal advice and are not signed agreements. AUIC office review is required before institutional use.",
      status: "active",
      version: "1.0.0",
      questionnaire,
      template
    }
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
