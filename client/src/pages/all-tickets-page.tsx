import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { getBasePath } from "@/lib/get-base-path";
import Sidebar from "@/components/layout/sidebar";
import Header from "@/components/layout/header";
import TicketList from "@/components/tickets/ticket-list";
import TicketFilters from "@/components/tickets/ticket-filters";
import { 
  Card, 
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import * as React from "react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Filter } from "lucide-react";
import { Category, Ticket, User } from "@shared/schema";

interface FilterState {
  status?: string;
  priority?: string;
  categoryId?: number;
  assignedToId?: number;
  companyName?: string;
}

export default function AllTicketsPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // By default, show only unassigned tickets
  const [filters, setFilters] = useState<FilterState>({
    assignedToId: 0 // 0 means Unassigned
  });

  // Set default dropdown value for Assigned To to 'Unassigned'
  const assignedToOptions = [
    { value: 0, label: 'Unassigned' },
    { value: -1, label: 'All Agents' },
    // ...other agent options will be added dynamically
  ];
  const { user } = useAuth();
  const isMobile = window.innerWidth < 768;
  // Remove basePath, let Vite handle the base path

  // Build query parameters for server-side filtering
  const buildQueryParams = () => {
    const params = new URLSearchParams();
    if (searchQuery) params.append('search', searchQuery);
    if (filters.status) params.append('status', filters.status);
    if (filters.priority) params.append('priority', filters.priority);
    if (filters.categoryId !== undefined && filters.categoryId !== null) params.append('categoryId', filters.categoryId.toString());
    // Only send assignedToId if filter is set and not 'All Agents'
    if (typeof filters.assignedToId !== 'undefined' && filters.assignedToId !== null) {
      params.append('assignedToId', filters.assignedToId.toString());
    }
    if (filters.companyName) params.append('companyName', filters.companyName);
    return params.toString();
  };

  // Helper function to compute status counts from tickets array
  const computeStatusCounts = (tickets: any[]) => {
    return tickets.reduce((acc, ticket) => {
      if (ticket.status === 'open') acc.open++;
      else if (ticket.status === 'in-progress' || ticket.status === 'in_progress') acc.inProgress++;
      else if (ticket.status === 'closed') acc.closed++;
      return acc;
    }, { open: 0, inProgress: 0, closed: 0 });
  };

  // Fetch all tickets (for admins and agents) with server-side filtering
  const { data: ticketsResponse, isLoading: isLoadingTickets, refetch } = useQuery<{
    tickets: any[];
    statusCounts: {
      open: number;
      inProgress: number;
      closed: number;
    };
  }>({
    queryKey: ["/api/tickets", searchQuery, JSON.stringify(filters)],
    queryFn: async () => {
      const queryParams = buildQueryParams();
      const endpoint = queryParams ? `/api/tickets?${queryParams}` : '/api/tickets';
      const response = await apiRequest("GET", endpoint);
      if (!response.ok) throw new Error('Failed to fetch tickets');
      
      const raw = await response.json();
      
      // Normalize response - handle both paginated and non-paginated formats
      const tickets = Array.isArray(raw) ? raw : (raw.tickets ?? []);
      const statusCounts = Array.isArray(raw) ? computeStatusCounts(tickets) : (raw.statusCounts ?? computeStatusCounts(tickets));
      
      // When normalizing tickets, preserve commentCount and only set comments array if present
  const normalizedTickets = tickets.map((ticket: any) => {
        // If backend provides comments array, keep it; otherwise, do not add empty array
        if (Array.isArray(ticket.comments)) {
          return { ...ticket, comments: ticket.comments };
        } else {
          // Do not add comments property if not present; preserve commentCount
          return { ...ticket };
        }
      });
      return { tickets: normalizedTickets, statusCounts };
    },
    enabled: !!user,
    refetchOnWindowFocus: false,
    staleTime: 0, // Always consider data stale
  });

  const tickets = ticketsResponse?.tickets || [];
  const statusCounts = ticketsResponse?.statusCounts;
  

  // Fetch ticket categories
  const { data: categories } = useQuery<Category[]>({
    queryKey: ["/api/categories"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/categories");
      return await res.json();
    },
    enabled: !!user,
  });

  // Fetch users (for assignment filter)
  const { data: users } = useQuery<User[]>({
    queryKey: ["/api/users"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/users");
      return await res.json();
    },
    enabled: !!user && user.role === "admin",
  });

  // Get ticket counts from backend response (filtered counts)
  const getTicketCounts = () => {
    if (!statusCounts) return { total: 0, open: 0, inProgress: 0, closed: 0 };
    
    return {
      total: tickets.length,
      open: statusCounts.open,
      inProgress: statusCounts.inProgress,
      closed: statusCounts.closed,
    };
  };

  const counts = getTicketCounts();

  // Handle filter changes
  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
  };

  // Handle search changes
  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
  };


  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar for larger screens, or as a slide-over for mobile */}
      <Sidebar isMobile={isMobile} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header toggleSidebar={() => setSidebarOpen(!sidebarOpen)} title="All Tickets" />

        {/* Main content scrollable area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          {/* Actions Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
            <div className="mb-4 md:mb-0">
              <h2 className="text-lg font-semibold text-gray-800">All Support Tickets</h2>
              <p className="text-sm text-gray-500">Manage and resolve tickets from all users</p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Search tickets..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  className="pl-10"
                />
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
              </div>
            </div>
          </div>

          {/* Tickets Stats */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
            <Card>
              <CardContent className="p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Total</p>
                  <div className="text-2xl font-semibold mt-1">{isLoadingTickets ? <Skeleton className="h-8 w-8" /> : counts.total}</div>
                </div>
                <div className="bg-gray-100 p-2 rounded-full text-gray-700">
                  <Filter className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Open</p>
                  <div className="text-2xl font-semibold mt-1">{isLoadingTickets ? <Skeleton className="h-8 w-8" /> : counts.open}</div>
                </div>
                <div className="bg-red-100 p-2 rounded-full text-red-600">
                  <div className="h-5 w-5 flex items-center justify-center font-bold">!</div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-500 font-medium">In Progress</p>
                  <div className="text-2xl font-semibold mt-1">{isLoadingTickets ? <Skeleton className="h-8 w-8" /> : counts.inProgress}</div>
                </div>
                <div className="bg-yellow-100 p-2 rounded-full text-yellow-600">
                  <div className="h-5 w-5 flex items-center justify-center">⏱️</div>
                </div>
              </CardContent>
            </Card>
            
            {/* <Card>
              <CardContent className="p-4 flex justify-between items-center">
             
                <div className="bg-blue-100 p-2 rounded-full text-blue-600">
                  <div className="h-5 w-5 flex items-center justify-center">✅</div>
                </div>
              </CardContent>
            </Card> */}
            
            <Card>
              <CardContent className="p-4 flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-500 font-medium">Closed</p>
                  <div className="text-2xl font-semibold mt-1">{isLoadingTickets ? <Skeleton className="h-8 w-8" /> : counts.closed}</div>
                </div>
                <div className="bg-green-100 p-2 rounded-full text-green-600">
                  <div className="h-5 w-5 flex items-center justify-center">✓</div>
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Filters */}
          <TicketFilters 
            categories={categories || []} 
            users={users || []} 
            tickets={tickets || []}
            showAssigneeFilter={true}
            initialFilters={filters}
            onFilterChange={handleFilterChange}
          />

          {/* Tickets List */}
          <Card>
            {isLoadingTickets ? (
              <CardContent className="p-6">
                <div className="space-y-4">
                  {[...Array(5)].map((_, index) => (
                    <Skeleton key={index} className="h-16 w-full" />
                  ))}
                </div>
              </CardContent>
            ) : tickets && tickets.length > 0 ? (
              <>
                <TicketList 
                  key={`${searchQuery}-${JSON.stringify(filters)}`}
                  tickets={tickets} 
                  showCreatedBy={true}
                  showAssignedTo={true}
                />
              </>
            ) : (
              <CardContent className="p-12 text-center">
                <h3 className="text-lg font-medium text-gray-900 mb-2">No tickets found</h3>
                <p className="text-gray-500 mb-6">
                  {Object.keys(filters).length > 0 || searchQuery
                    ? "Try adjusting your filters or search query"
                    : "There are no tickets in the system yet"}
                </p>
              </CardContent>
            )}
          </Card>

        </main>
      </div>
    </div>
  );
}
