import React, { useState } from "react";
import { Copy, Check, Clipboard, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DataCard } from "./DataCard";
import seedData from "@/features/platform/onboarding/lib/seed.json";
import { SECTION_TYPES } from "../config/templates";

interface CustomSetupStepsProps {
  currentJson?: any;
  onJsonUpdate?: (newJson: any) => void;
  onBack?: () => void;
}

function useCopyToClipboard(): [
  string | null,
  (text: string) => Promise<boolean>
] {
  const [copiedText, setCopiedText] = useState<string | null>(null);

  const copy = React.useCallback(async (text: string) => {
    if (!navigator?.clipboard) {
      console.warn("Clipboard not supported");
      return false;
    }

    try {
      await navigator.clipboard.writeText(text);
      setCopiedText(text);
      return true;
    } catch (error) {
      console.warn("Copy failed", error);
      setCopiedText(null);
      return false;
    }
  }, []);

  return [copiedText, copy];
}

// Get complete setup configuration from seed data
function getCompleteSetupJson() {
  return seedData;
}

const money = (cents: number) => `$${(cents / 100).toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function CustomSetupSteps({
  currentJson,
  onJsonUpdate = () => {},
  onBack,
}: CustomSetupStepsProps) {
  const [, copy] = useCopyToClipboard();
  const [copiedItems, setCopiedItems] = useState<Record<string, boolean>>({});
  const [customJson, setCustomJson] = useState("");
  const [jsonError, setJsonError] = useState("");

  // Use complete setup JSON as the base
  const completeJson = getCompleteSetupJson();

  const copyToClipboard = async (text: string, itemKey: string) => {
    try {
      const success = await copy(text);
      if (success) {
        setCopiedItems((prev) => ({ ...prev, [itemKey]: true }));
        setTimeout(() => {
          setCopiedItems((prev) => ({ ...prev, [itemKey]: false }));
        }, 2000);
      }
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // Generate the AI prompt focused on dealership customization
  const generateAIPrompt = () => {
    const data = seedData;
    return `I need help customizing my auto dealership configuration. I've pasted my current setup.

**Your first response should be:**

Start by telling me what this JSON configuration currently contains:

**DEALERSHIP INFORMATION:**
- Name: ${data.dealership.name}
- Address: ${data.dealership.addressLine1}, ${data.dealership.city}, ${data.dealership.state} ${data.dealership.postalCode}
- Currency: ${data.dealership.currencyCode}

**INVENTORY:**
- Makes: ${data.vehicleMakes.map((make) => make.name).join(", ")}
- Vehicles: ${data.vehicles.length} vehicles including ${data.vehicles.slice(0, 3).map((vehicle) => `${vehicle.year} ${vehicle.make} ${vehicle.model}`).join(", ")}

**SERVICE & PARTS:**
- Service packages: ${data.services.map((service) => `${service.name} (${money(service.priceCents)})`).join(", ")}
- Parts: ${data.parts.length} stocked parts

**FINANCE & ACCOUNTING:**
- Finance products: ${data.financeProducts.map((product) => product.name).join(", ")}
- Accounting mappings: ${data.accountingMappings.length} source-to-account mappings
- Payment providers: ${data.paymentProviders.map((provider) => provider.name).join(", ")}

**SALES:**
- Lead routing: ${data.leadRoutingRules.map((rule) => rule.name).join(", ")}
- Staff roles: ${data.staff.map((role) => role.role).join(", ")}

All prices are whole numbers of cents (for example 8995 is $89.95).

Then ask: "This is what your dealership configuration currently has. What would you like to change?
As the user provides more changes to the JSON, keep asking what changes and once the user is finished and indicates they are done, return the JSON and tell them to paste it into the dashboard." Talk to the user in Spanish.

After I tell you what to change, modify the JSON and provide the complete updated configuration for me to paste into the dashboard.`;
  };

  const [jsonApplied, setJsonApplied] = useState(false);

  const validateAndApplyJson = () => {
    try {
      const parsed = JSON.parse(customJson);

      const requiredKeys = SECTION_TYPES;
      const missingKeys = requiredKeys.filter((key) => {
        if (key === "dealership") {
          return !parsed[key] || typeof parsed[key] !== "object";
        }
        return !parsed[key] || !Array.isArray(parsed[key]);
      });

      if (missingKeys.length > 0) {
        setJsonError(`Missing required keys: ${missingKeys.join(", ")}`);
        return;
      }

      onJsonUpdate(parsed);
      setJsonApplied(true);
      setJsonError("");
    } catch (err) {
      setJsonError("El JSON no es válido. Revisa el formato.");
    }
  };

  const steps = [
    {
      number: 1,
      title: "Copia la configuración base",
      description: "Parte de la plantilla completa en JSON",
      content: (
        <DataCard
          title="Datos iniciales"
          content={JSON.stringify(completeJson, null, 2)}
          onCopy={copyToClipboard}
          copied={copiedItems.json || false}
          copyKey="json"
        />
      ),
    },
    {
      number: 2,
      title: "Copia las instrucciones para la IA",
      description:
        "Pégalas en cualquier asistente de IA para obtener tu configuración a medida",
      content: (
        <DataCard
          title="Instrucciones para la IA"
          content={generateAIPrompt()}
          onCopy={copyToClipboard}
          copied={copiedItems.prompt || false}
          copyKey="prompt"
        />
      ),
    },
    {
      number: 3,
      title: "Conversa con la IA",
      description:
        "La IA te va a preguntar por tu negocio, tus vehículos y tus servicios",
      content: (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">
            La IA te va a preguntar, por ejemplo:
          </p>
          <ul className="text-sm text-muted-foreground space-y-1 ml-4">
            <li>• ¿Qué marcas y modelos vendes?</li>
            <li>• ¿Qué vehículos tienes disponibles?</li>
            <li>• ¿Qué roles del personal necesitan acceso?</li>
            <li>• ¿Qué servicios de taller ofreces?</li>
          </ul>
          <p className="text-sm text-muted-foreground">
            Responde sus preguntas y te dará tu configuración en JSON.
          </p>
        </div>
      ),
    },
    {
      number: 4,
      title: "Pega tu JSON",
      description: "Pega acá la configuración que generó la IA",
      content: (
        <div className="rounded-lg border overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-muted border-b">
            <span className="text-sm font-medium text-muted-foreground">
              Custom Onboarding Data
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                try {
                  const text = await navigator.clipboard.readText();
                  setCustomJson(text);
                  setJsonError("");
                } catch (err) {
                  console.error("Failed to paste:", err);
                }
              }}
              className="h-6 w-6 p-0 hover:bg-background/80"
            >
              <Clipboard className="h-3 w-3 text-muted-foreground" />
            </Button>
          </div>
          <div className="bg-background">
            <Textarea
              placeholder="Pega acá tu configuración en JSON..."
              value={customJson}
              onChange={(e) => {
                setCustomJson(e.target.value);
                setJsonError("");
              }}
              className="min-h-[200px] font-mono text-xs resize-none border-0 bg-transparent focus:outline-none p-4 rounded-none"
            />
          </div>
          {jsonError && (
            <div className="px-4 pb-4">
              <div className="bg-destructive/10 border border-destructive/20 rounded-md p-2">
                <p className="text-xs text-destructive">{jsonError}</p>
              </div>
            </div>
          )}
          <div className="flex items-center justify-end px-4 py-2 bg-muted border-t">
            <Button
              size="sm"
              onClick={validateAndApplyJson}
              disabled={!customJson.trim()}
            >
              Aplicar configuración
            </Button>
          </div>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {jsonApplied && onBack && (
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setJsonApplied(false);
              onBack();
            }}
            className="h-8 px-2"
          >
            <ArrowLeft className="h-4 w-4 mr-1" />
            Volver
          </Button>
        </div>
      )}

      <div className="space-y-2">
        <Label className="text-sm font-medium">
          Configuración a medida
        </Label>
        <p className="text-xs text-muted-foreground">
          Sigue estos pasos para armar una configuración a medida con ayuda de una IA
          assistance.
        </p>
      </div>

      <div className="space-y-0">
        {steps.map((step, index) => (
          <div key={step.number} className="relative">
            {/* Connecting line between sections */}
            {index < steps.length - 1 && (
              <div className="absolute left-3 top-3 bottom-0 w-[1px] bg-border"></div>
            )}

            {/* Section header with number badge */}
            <div className="flex items-center space-x-3 mb-2 relative">
              <div className="inline-flex size-6 items-center justify-center rounded-sm border border-border bg-background text-sm text-foreground shadow-sm z-10">
                {step.number}
              </div>
              <Label className="text-sm font-medium text-foreground">
                {step.title}
              </Label>
            </div>

            {/* Section items */}
            <div className="pl-9">
              <div className="pb-6">
                <p className="text-xs text-muted-foreground mb-3">
                  {step.description}
                </p>
                {step.content}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
