"use client"

import { useState, useEffect } from "react"
import {
  Route,
  Plus,
  Map,
  Users,
  Phone,
  Navigation,
  FileText,
  AlertTriangle,
  Mic,
  Camera,
  Package,
  Clock,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Truck,
  Bike,
  Car,
  Sparkles,
  X,
  GripVertical,
  Search,
  MapPin,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"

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

interface Client {
  id: string
  name: string
  address: string
  notes: string
}

const INITIAL_STOPS: Stop[] = [
  {
    id: "1",
    address: "Via Maqueda 120, Palermo",
    cliente: "Bar Centrale",
    packages: 3,
    eta: "09:15",
    status: "da_consegnare",
    phone: "+39 091 123456",
    notes: "Citofonare al secondo piano",
    isNarrowStreet: false,
  },
  {
    id: "2",
    address: "Vicolo dei Miracoli 8, Palermo",
    cliente: "Trattoria Nonna Rosa",
    packages: 2,
    eta: "09:35",
    status: "da_consegnare",
    phone: "+39 091 234567",
    notes: "",
    isNarrowStreet: true,
  },
  {
    id: "3",
    address: "Cortile Cascino 4, Corleone",
    cliente: "Alimentari Ferraro",
    packages: 5,
    eta: "10:20",
    status: "da_consegnare",
    phone: "+39 091 345678",
    notes: "Lasciare al portiere",
    isNarrowStreet: true,
  },
]

const INITIAL_CLIENTS: Client[] = [
  {
    id: "c1",
    name: "Bar Salvo",
    address: "Via Roma 45, Catania",
    notes: "Citofonare sul retro",
  },
  {
    id: "c2",
    name: "Trattoria da Calogero",
    address: "Piazza Duomo 12, Siracusa",
    notes: "Chiuso il martedì",
  },
  {
    id: "c3",
    name: "Pasticceria Ferrara",
    address: "Corso Vittorio Emanuele 88, Palermo",
    notes: "Lasciare al portiere",
  },
  {
    id: "c4",
    name: "Macelleria Puglisi",
    address: "Via Etnea 234, Catania",
    notes: "Solo mattina",
  },
]

export default function TriscelRoute() {
  const [activeView, setActiveView] = useState<
    "route" | "add" | "map" | "clients"
  >("route")
  const [stops, setStops] = useState<Stop[]>(INITIAL_STOPS)
  const [clients, setClients] = useState<Client[]>(INITIAL_CLIENTS)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [vehicleProfile, setVehicleProfile] =
    useState<VehicleProfile>("furgone_compatto")
  const [isListening, setIsListening] = useState(false)
  const [showOcrSheet, setShowOcrSheet] = useState(false)
  const [showPaywall, setShowPaywall] = useState(false)
  const [newAddress, setNewAddress] = useState("")
  const [ztlStatus, setZtlStatus] = useState<"active" | "expired">("active")
  const [ocrScanning, setOcrScanning] = useState(false)
  const [scannedAddresses, setScannedAddresses] = useState<string[]>([])

  // Load from localStorage on mount
  useEffect(() => {
    const savedStops = localStorage.getItem("triscel_stops")
    const savedClients = localStorage.getItem("triscel_clients")
    if (savedStops) setStops(JSON.parse(savedStops))
    if (savedClients) setClients(JSON.parse(savedClients))
  }, [])

  // Save to localStorage on change
  useEffect(() => {
    localStorage.setItem("triscel_stops", JSON.stringify(stops))
  }, [stops])

  useEffect(() => {
    localStorage.setItem("triscel_clients", JSON.stringify(clients))
  }, [clients])

  const handleOptimize = () => {
    setIsOptimizing(true)
    setTimeout(() => {
      // Simulate route optimization by clustering stops
      const optimizedStops = [...stops].sort((a, b) => {
        // Group by area (simulated clustering)
        if (a.address.includes("Palermo") && !b.address.includes("Palermo"))
          return -1
        if (!a.address.includes("Palermo") && b.address.includes("Palermo"))
          return 1
        return 0
      })

      // Assign cluster IDs to nearby stops
      let clusterCount = 1
      optimizedStops.forEach((stop, index) => {
        if (
          index > 0 &&
          optimizedStops[index - 1].address.split(",")[1]?.trim() ===
            stop.address.split(",")[1]?.trim()
        ) {
          stop.clusterId = `cluster_${clusterCount}`
          optimizedStops[index - 1].clusterId = `cluster_${clusterCount}`
        } else if (index < optimizedStops.length - 1) {
          clusterCount++
        }
      })

      // Update ETAs
      let baseTime = 9 * 60 // 9:00 in minutes
      optimizedStops.forEach((stop) => {
        const hours = Math.floor(baseTime / 60)
        const mins = baseTime % 60
        stop.eta = `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}`
        baseTime += 15 + Math.random() * 10
      })

      setStops(optimizedStops)
      setIsOptimizing(false)
    }, 1500)
  }

  const addStop = (address: string) => {
    if (stops.length >= 5) {
      setShowPaywall(true)
      return
    }

    const isNarrow =
      address.toLowerCase().includes("vicolo") ||
      address.toLowerCase().includes("cortile") ||
      address.toLowerCase().includes("centro storico")

    const newStop: Stop = {
      id: `stop_${Date.now()}`,
      address,
      cliente: "Nuovo Cliente",
      packages: 1,
      eta: "--:--",
      status: "da_consegnare",
      phone: "",
      notes: "",
      isNarrowStreet: isNarrow,
    }

    setStops([...stops, newStop])
    setNewAddress("")
  }

  const updateStopStatus = (stopId: string, status: DeliveryStatus) => {
    setStops(
      stops.map((s) => (s.id === stopId ? { ...s, status } : s))
    )
  }

  const handleVoiceInput = () => {
    setIsListening(true)
    setTimeout(() => {
      setIsListening(false)
      setNewAddress("Piazza Pretoria 1, Palermo")
    }, 2000)
  }

  const handleOcrScan = () => {
    setOcrScanning(true)
    setScannedAddresses([])
    setTimeout(() => {
      setScannedAddresses([
        "Via Maqueda 120, Palermo",
        "Contrada Grottarossa snc, Caltanissetta",
        "Cortile Cascino 4, Corleone",
      ])
      setOcrScanning(false)
    }, 2000)
  }

  const renderStatusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case "da_consegnare":
        return (
          <Badge variant="outline" className="border-primary text-primary">
            <Package className="mr-1 h-3 w-3" />
            Da consegnare
          </Badge>
        )
      case "consegnato":
        return (
          <Badge className="bg-accent text-accent-foreground">
            <CheckCircle2 className="mr-1 h-3 w-3" />
            Consegnato
          </Badge>
        )
      case "mancato":
        return (
          <Badge variant="destructive">
            <XCircle className="mr-1 h-3 w-3" />
            Mancato
          </Badge>
        )
    }
  }

  const getVehicleIcon = (profile: VehicleProfile) => {
    switch (profile) {
      case "scooter":
        return <Bike className="h-4 w-4" />
      case "furgone_compatto":
        return <Car className="h-4 w-4" />
      case "furgone_grande":
        return <Truck className="h-4 w-4" />
    }
  }

  const getVehicleName = (profile: VehicleProfile) => {
    switch (profile) {
      case "scooter":
        return "Scooter/E-Bike"
      case "furgone_compatto":
        return "Furgone Compatto"
      case "furgone_grande":
        return "Furgone Grande"
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="flex h-14 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Route className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-semibold text-foreground">Triscel Route</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={ztlStatus === "active" ? "default" : "secondary"}
              className={
                ztlStatus === "active"
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent text-accent-foreground"
              }
              onClick={() =>
                setZtlStatus(ztlStatus === "active" ? "expired" : "active")
              }
            >
              {ztlStatus === "active" ? "ZTL Attiva" : "ZTL Scaduta"}
            </Badge>
            <Badge variant="outline" className="flex items-center gap-1">
              {getVehicleIcon(vehicleProfile)}
              <span className="hidden sm:inline">{getVehicleName(vehicleProfile)}</span>
            </Badge>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-auto pb-20">
        {/* View 1: Active Route */}
        {activeView === "route" && (
          <div className="p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">
                Percorso Attivo
              </h2>
              <Badge variant="outline" className="text-muted-foreground">
                {stops.filter((s) => s.status === "da_consegnare").length}{" "}
                fermate rimanenti
              </Badge>
            </div>

            {isOptimizing ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="bg-card">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <Skeleton className="h-10 w-10 rounded-lg" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-3 w-1/2" />
                          <Skeleton className="h-6 w-24" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {stops.map((stop, index) => (
                  <Card
                    key={stop.id}
                    className={`bg-card transition-all ${stop.status === "consegnato" ? "opacity-60" : ""}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex flex-col items-center">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                            <GripVertical className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <span className="mt-1 text-xs text-muted-foreground">
                            #{index + 1}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium text-foreground">
                                {stop.cliente}
                              </p>
                              <p className="truncate text-sm text-muted-foreground">
                                {stop.address}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                              <Clock className="h-3 w-3" />
                              {stop.eta}
                            </div>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            {renderStatusBadge(stop.status)}
                            <Badge variant="outline" className="text-xs">
                              <Package className="mr-1 h-3 w-3" />
                              {stop.packages} colli
                            </Badge>
                            {stop.isNarrowStreet && (
                              <Badge
                                variant="outline"
                                className="border-primary/50 bg-primary/10 text-primary"
                              >
                                <AlertTriangle className="mr-1 h-3 w-3" />
                                Strada Stretta - A Piedi
                              </Badge>
                            )}
                            {stop.clusterId && (
                              <Badge className="bg-accent/20 text-accent">
                                <MapPin className="mr-1 h-3 w-3" />
                                Punto di Sosta
                              </Badge>
                            )}
                          </div>

                          <div className="mt-3 flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8"
                              onClick={() =>
                                window.open(`tel:${stop.phone}`, "_self")
                              }
                            >
                              <Phone className="mr-1 h-3 w-3" />
                              Chiama
                            </Button>
                            <Button size="sm" variant="outline" className="h-8">
                              <Navigation className="mr-1 h-3 w-3" />
                              Naviga
                            </Button>
                            <Sheet>
                              <SheetTrigger asChild>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-8"
                                >
                                  <FileText className="h-3 w-3" />
                                </Button>
                              </SheetTrigger>
                              <SheetContent
                                side="bottom"
                                className="bg-card"
                              >
                                <SheetHeader>
                                  <SheetTitle className="text-foreground">
                                    Note - {stop.cliente}
                                  </SheetTitle>
                                </SheetHeader>
                                <div className="mt-4 space-y-4">
                                  <p className="text-muted-foreground">
                                    {stop.notes || "Nessuna nota"}
                                  </p>
                                  <div className="flex gap-2">
                                    <Button
                                      className="flex-1"
                                      onClick={() =>
                                        updateStopStatus(stop.id, "consegnato")
                                      }
                                    >
                                      <CheckCircle2 className="mr-2 h-4 w-4" />
                                      Consegnato
                                    </Button>
                                    <Button
                                      variant="destructive"
                                      className="flex-1"
                                      onClick={() =>
                                        updateStopStatus(stop.id, "mancato")
                                      }
                                    >
                                      <XCircle className="mr-2 h-4 w-4" />
                                      Mancato
                                    </Button>
                                  </div>
                                </div>
                              </SheetContent>
                            </Sheet>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Floating Optimize Button */}
            <Button
              size="lg"
              className="fixed bottom-24 right-4 z-40 h-14 gap-2 rounded-full bg-primary px-6 text-primary-foreground shadow-lg"
              onClick={handleOptimize}
              disabled={isOptimizing}
            >
              <Sparkles className="h-5 w-5" />
              {isOptimizing ? "Ottimizzando..." : "Ottimizza Percorso"}
            </Button>
          </div>
        )}

        {/* View 2: Add Stops */}
        {activeView === "add" && (
          <div className="p-4">
            <h2 className="mb-4 text-lg font-semibold text-foreground">
              Aggiungi Fermate
            </h2>

            <Card className="mb-4 bg-card">
              <CardContent className="p-4">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Cerca indirizzo..."
                      className="bg-secondary pl-9"
                      value={newAddress}
                      onChange={(e) => setNewAddress(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && newAddress)
                          addStop(newAddress)
                      }}
                    />
                  </div>
                  <Button
                    size="icon"
                    variant="outline"
                    className={`shrink-0 ${isListening ? "bg-primary text-primary-foreground" : ""}`}
                    onClick={handleVoiceInput}
                  >
                    <Mic className="h-4 w-4" />
                  </Button>
                </div>
                {isListening && (
                  <p className="mt-2 animate-pulse text-center text-sm text-primary">
                    Ascolto in corso...
                  </p>
                )}
              </CardContent>
            </Card>

            <Button
              variant="outline"
              className="mb-4 w-full justify-start gap-2"
              onClick={() => setShowOcrSheet(true)}
            >
              <Camera className="h-4 w-4" />
              Scansiona Bolla di Consegna (OCR)
            </Button>

            {newAddress && (
              <Card className="mb-4 bg-card">
                <CardContent className="p-4">
                  <p className="mb-2 text-sm text-muted-foreground">
                    Indirizzo rilevato:
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-foreground">{newAddress}</p>
                    <Button size="sm" onClick={() => addStop(newAddress)}>
                      <Plus className="mr-1 h-4 w-4" />
                      Aggiungi
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="mb-4">
              <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                Suggerimenti Rapidi
              </h3>
              <div className="flex flex-wrap gap-2">
                {[
                  "Via Roma 1, Palermo",
                  "Piazza Duomo, Catania",
                  "Corso Umberto, Messina",
                ].map((addr) => (
                  <Button
                    key={addr}
                    variant="outline"
                    size="sm"
                    onClick={() => setNewAddress(addr)}
                  >
                    {addr}
                  </Button>
                ))}
              </div>
            </div>

            <Card className="bg-card">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">
                  Fermate Attuali ({stops.length}/5)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {stops.map((stop) => (
                  <div
                    key={stop.id}
                    className="flex items-center justify-between rounded-lg bg-secondary p-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {stop.cliente}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {stop.address}
                      </p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="shrink-0"
                      onClick={() =>
                        setStops(stops.filter((s) => s.id !== stop.id))
                      }
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* OCR Sheet */}
            <Sheet open={showOcrSheet} onOpenChange={setShowOcrSheet}>
              <SheetContent side="bottom" className="h-[80vh] bg-card">
                <SheetHeader>
                  <SheetTitle className="text-foreground">
                    Scansione OCR
                  </SheetTitle>
                </SheetHeader>
                <div className="mt-4 space-y-4">
                  <div className="flex aspect-[4/3] items-center justify-center rounded-lg bg-secondary">
                    {ocrScanning ? (
                      <div className="text-center">
                        <div className="mx-auto mb-2 h-16 w-16 animate-pulse rounded-full border-4 border-primary border-t-transparent" />
                        <p className="text-sm text-muted-foreground">
                          Analisi in corso...
                        </p>
                      </div>
                    ) : scannedAddresses.length > 0 ? (
                      <div className="p-4 text-center">
                        <CheckCircle2 className="mx-auto mb-2 h-12 w-12 text-accent" />
                        <p className="text-sm text-muted-foreground">
                          Indirizzi rilevati!
                        </p>
                      </div>
                    ) : (
                      <div className="text-center">
                        <Camera className="mx-auto mb-2 h-12 w-12 text-muted-foreground" />
                        <p className="text-sm text-muted-foreground">
                          Inquadra la bolla di consegna
                        </p>
                      </div>
                    )}
                  </div>

                  {!ocrScanning && scannedAddresses.length === 0 && (
                    <Button className="w-full" onClick={handleOcrScan}>
                      <Camera className="mr-2 h-4 w-4" />
                      Avvia Scansione
                    </Button>
                  )}

                  {scannedAddresses.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-medium text-foreground">
                        Indirizzi Trovati:
                      </p>
                      {scannedAddresses.map((addr, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between rounded-lg bg-secondary p-3"
                        >
                          <p className="text-sm text-foreground">{addr}</p>
                          <Button
                            size="sm"
                            onClick={() => {
                              addStop(addr)
                              setScannedAddresses(
                                scannedAddresses.filter((_, j) => j !== i)
                              )
                            }}
                          >
                            Aggiungi
                          </Button>
                        </div>
                      ))}
                      <Button
                        className="mt-4 w-full"
                        onClick={() => {
                          scannedAddresses.forEach((addr) => addStop(addr))
                          setScannedAddresses([])
                          setShowOcrSheet(false)
                        }}
                      >
                        Aggiungi Tutti
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        )}

        {/* View 3: Map */}
        {activeView === "map" && (
          <div className="relative h-[calc(100vh-8rem)]">
            {/* Simulated Map */}
            <div className="absolute inset-0 bg-secondary">
              <div className="relative h-full w-full overflow-hidden">
                {/* Grid pattern */}
                <svg className="absolute inset-0 h-full w-full opacity-20">
                  <defs>
                    <pattern
                      id="grid"
                      width="40"
                      height="40"
                      patternUnits="userSpaceOnUse"
                    >
                      <path
                        d="M 40 0 L 0 0 0 40"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="0.5"
                      />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>

                {/* Route line */}
                <svg className="absolute inset-0 h-full w-full">
                  <path
                    d="M 50 100 Q 100 150 150 120 T 250 200 T 300 280"
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray="8 4"
                  />
                </svg>

                {/* Stop markers */}
                {stops.map((stop, i) => (
                  <div
                    key={stop.id}
                    className="absolute"
                    style={{
                      left: `${20 + i * 25}%`,
                      top: `${30 + i * 15}%`,
                    }}
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full shadow-lg ${
                        stop.isNarrowStreet &&
                        vehicleProfile !== "scooter"
                          ? "bg-primary"
                          : "bg-accent"
                      }`}
                    >
                      {stop.isNarrowStreet &&
                      vehicleProfile !== "scooter" ? (
                        <AlertTriangle className="h-4 w-4 text-primary-foreground" />
                      ) : (
                        <span className="text-xs font-bold text-accent-foreground">
                          {i + 1}
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                {/* Map attribution */}
                <div className="absolute bottom-2 right-2 rounded bg-background/80 px-2 py-1 text-xs text-muted-foreground">
                  Mapbox GL Simulation
                </div>
              </div>
            </div>

            {/* Vehicle Profile Selector */}
            <div className="absolute left-4 top-4 z-10">
              <Card className="bg-card/95 backdrop-blur">
                <CardContent className="p-2">
                  <p className="mb-2 text-xs text-muted-foreground">
                    Profilo Veicolo
                  </p>
                  <div className="flex flex-col gap-1">
                    {(
                      ["scooter", "furgone_compatto", "furgone_grande"] as const
                    ).map((profile) => (
                      <Button
                        key={profile}
                        variant={
                          vehicleProfile === profile ? "default" : "ghost"
                        }
                        size="sm"
                        className="justify-start"
                        onClick={() => setVehicleProfile(profile)}
                      >
                        {getVehicleIcon(profile)}
                        <span className="ml-2">{getVehicleName(profile)}</span>
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Legend */}
            <div className="absolute bottom-4 left-4 z-10">
              <Card className="bg-card/95 backdrop-blur">
                <CardContent className="p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">
                    Legenda
                  </p>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <div className="h-3 w-3 rounded-full bg-accent" />
                      <span className="text-foreground">Fermata Standard</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <div className="h-3 w-3 rounded-full bg-primary" />
                      <span className="text-foreground">Strada Stretta</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* View 4: Clients */}
        {activeView === "clients" && (
          <div className="p-4">
            <h2 className="mb-4 text-lg font-semibold text-foreground">
              Rubrica Clienti
            </h2>

            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cerca cliente..."
                  className="bg-secondary pl-9"
                />
              </div>
            </div>

            <div className="space-y-3">
              {clients.map((client) => (
                <Card key={client.id} className="bg-card">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground">
                          {client.name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {client.address}
                        </p>
                        {client.notes && (
                          <p className="mt-2 rounded bg-secondary px-2 py-1 text-xs text-primary">
                            {client.notes}
                          </p>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setNewAddress(client.address)}
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="flex h-16 items-center justify-around">
          {[
            { id: "route", icon: Route, label: "Percorso" },
            { id: "add", icon: Plus, label: "Aggiungi" },
            { id: "map", icon: Map, label: "Mappa" },
            { id: "clients", icon: Users, label: "Clienti" },
          ].map((item) => (
            <button
              key={item.id}
              className={`flex flex-1 flex-col items-center gap-1 py-2 transition-colors ${
                activeView === item.id
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              onClick={() =>
                setActiveView(item.id as typeof activeView)
              }
            >
              <item.icon className="h-5 w-5" />
              <span className="text-xs">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Paywall Dialog */}
      <Dialog open={showPaywall} onOpenChange={setShowPaywall}>
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Sparkles className="h-5 w-5 text-primary" />
              Passa a Triscel Pro
            </DialogTitle>
            <DialogDescription>
              Sblocca fermate illimitate e funzionalità avanzate
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              {[
                "Fermate illimitate",
                "Ottimizzazione avanzata con AI",
                "Storico percorsi",
                "Export report",
                "Supporto prioritario",
              ].map((feature) => (
                <div key={feature} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-accent" />
                  <span className="text-sm text-foreground">{feature}</span>
                </div>
              ))}
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-foreground">
                9.99€
                <span className="text-base font-normal text-muted-foreground">
                  /mese
                </span>
              </p>
            </div>
            <Button
              className="w-full"
              size="lg"
              onClick={() => setShowPaywall(false)}
            >
              Inizia Prova Gratuita
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              7 giorni gratis, cancella quando vuoi
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
