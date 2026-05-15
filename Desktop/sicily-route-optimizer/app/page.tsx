"use client"

import { useState, useEffect } from "react"
import {
  Route, Plus, Map, Users, Phone, Navigation, FileText, AlertTriangle, Mic, Camera, Package, 
  Clock, CheckCircle2, XCircle, ChevronRight, Truck, Bike, Car, Sparkles, X, GripVertical, Search, MapPin
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { supabase } from "@/lib/supabaseClient"

type DeliveryStatus = "da_consegnare" | "consegnato" | "mancato"
type VehicleProfile = "scooter" | "furgone_compatto" | "furgone_grande"

interface Stop {
  id: string
  address: string
  cliente: string
  packages: number
  eta: string
  status: DeliveryStatus
  phone: string
  notes: string
  isNarrowStreet: boolean
  clusterId?: string
}

export default function TriscelRoute() {
  const [activeView, setActiveView] = useState<"route" | "add" | "map" | "clients">("route")
  const [stops, setStops] = useState<Stop[]>([])
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [vehicleProfile, setVehicleProfile] = useState<VehicleProfile>("furgone_compatto")
  const [isListening, setIsListening] = useState(false)
  const [showOcrSheet, setShowOcrSheet] = useState(false)
  const [showPaywall, setShowPaywall] = useState(false)
  const [newAddress, setNewAddress] = useState("")
  const [ztlStatus, setZtlStatus] = useState<"active" | "expired">("active")
  const [ocrScanning, setOcrScanning] = useState(false)
  const [scannedAddresses, setScannedAddresses] = useState<string[]>([])

  // --- SUPABASE: CARICAMENTO INIZIALE ---
  useEffect(() => {
    const fetchStops = async () => {
      const { data, error } = await supabase
        .from('stops')
        .select('*')
        .order('created_at', { ascending: true })
      
      if (error) console.error("Errore Supabase:", error.message)
      else if (data) {
        const formattedStops: Stop[] = data.map(s => ({
          id: s.id,
          address: s.address,
          cliente: s.cliente || "Cliente",
          packages: s.package_count || 1,
          eta: s.eta || "--:--",
          status: s.status as DeliveryStatus,
          phone: s.phone || "",
          notes: s.notes || "",
          isNarrowStreet: s.is_narrow_street || false
        }))
        setStops(formattedStops)
      }
    }
    fetchStops()
  }, [])

  // --- SUPABASE: AGGIUNTA FERMATA ---
  const addStop = async (address: string) => {
    if (stops.length >= 20) { // Limite aumentato per te
      setShowPaywall(true)
      return
    }

    const isNarrow = address.toLowerCase().includes("vicolo") || 
                     address.toLowerCase().includes("cortile") || 
                     address.toLowerCase().includes("centro storico")

    const { data, error } = await supabase
      .from('stops')
      .insert([{
        address,
        cliente: "Nuovo Cliente",
        package_count: 1,
        status: "da_consegnare",
        is_narrow_street: isNarrow,
        eta: "--:--"
      }])
      .select()

    if (error) console.error("Errore inserimento:", error.message)
    else if (data) {
      const newStop: Stop = {
        id: data[0].id,
        address: data[0].address,
        cliente: data[0].cliente,
        packages: data[0].package_count,
        eta: data[0].eta,
        status: data[0].status,
        phone: "",
        notes: "",
        isNarrowStreet: data[0].is_narrow_street
      }
      setStops([...stops, newStop])
      setNewAddress("")
    }
  }

  // --- SUPABASE: AGGIORNAMENTO STATO ---
  const updateStopStatus = async (stopId: string, status: DeliveryStatus) => {
    const { error } = await supabase
      .from('stops')
      .update({ status })
      .eq('id', stopId)

    if (error) console.error("Errore aggiornamento:", error.message)
    else {
      setStops(stops.map((s) => (s.id === stopId ? { ...s, status } : s)))
    }
  }

  const handleOptimize = () => {
    setIsOptimizing(true)
    setTimeout(() => {
      const optimizedStops = [...stops].sort((a, b) => 
        a.address.includes("Palermo") ? -1 : 1
      )
      setStops(optimizedStops)
      setIsOptimizing(false)
    }, 1500)
  }

  const renderStatusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case "da_consegnare": return <Badge variant="outline" className="border-primary text-primary"><Package className="mr-1 h-3 w-3" />Da consegnare</Badge>
      case "consegnato": return <Badge className="bg-accent text-accent-foreground"><CheckCircle2 className="mr-1 h-3 w-3" />Consegnato</Badge>
      case "mancato": return <Badge variant="destructive"><XCircle className="mr-1 h-3 w-3" />Mancato</Badge>
    }
  }

  const getVehicleIcon = (profile: VehicleProfile) => {
    if (profile === "scooter") return <Bike className="h-4 w-4" />
    if (profile === "furgone_compatto") return <Car className="h-4 w-4" />
    return <Truck className="h-4 w-4" />
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <Route className="h-6 w-6 text-primary" />
            <span className="font-semibold text-foreground">Triscel Route</span>
          </div>
          <Badge variant={ztlStatus === "active" ? "default" : "secondary"}>
            {ztlStatus === "active" ? "ZTL Attiva" : "ZTL Libera"}
          </Badge>
        </div>
      </header>

      <main className="flex-1 overflow-auto pb-20 p-4">
        {activeView === "route" && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Percorso Attivo</h2>
            {stops.map((stop, index) => (
              <Card key={stop.id} className={stop.status === "consegnato" ? "opacity-60" : ""}>
                <CardContent className="p-4 flex items-start gap-3">
                  <div className="text-xs font-bold bg-secondary p-2 rounded">#{index + 1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{stop.address}</p>
                    <div className="flex gap-2 mt-2">
                      {renderStatusBadge(stop.status)}
                      {stop.isNarrowStreet && <Badge variant="destructive">Strada Stretta</Badge>}
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Button size="sm" variant="outline" onClick={() => updateStopStatus(stop.id, "consegnato")}>Consegnato</Button>
                      <Button size="sm" variant="ghost" onClick={() => updateStopStatus(stop.id, "mancato")}>Mancato</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeView === "add" && (
          <div className="space-y-4">
            <Input 
              placeholder="Inserisci indirizzo (es. Via Roma, Palermo)" 
              value={newAddress} 
              onChange={(e) => setNewAddress(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addStop(newAddress)}
            />
            <Button className="w-full" onClick={() => addStop(newAddress)}>Aggiungi Fermata</Button>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 h-16 border-t bg-card flex justify-around items-center">
        <button onClick={() => setActiveView("route")} className={activeView === "route" ? "text-primary" : ""}>
          <Route className="mx-auto" /><span className="text-xs">Percorso</span>
        </button>
        <button onClick={() => setActiveView("add")} className={activeView === "add" ? "text-primary" : ""}>
          <Plus className="mx-auto" /><span className="text-xs">Aggiungi</span>
        </button>
      </nav>
      
      <Button className="fixed bottom-20 right-4 rounded-full shadow-xl" onClick={handleOptimize}>
        <Sparkles className="mr-2 h-4 w-4" /> Ottimizza
      </Button>
    </div>
  )
}
