import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Plus, 
  Search, 
  Trash2, 
  Edit, 
  ArrowUpDown, 
  TrendingUp, 
  TrendingDown, 
  X,
  ListPlus,
  Eye,
  ChevronDown,
  ChevronUp,
  FolderPlus,
  RefreshCw
} from "lucide-react";
import DashboardService, { CustomListService } from "@/services/dashboardService";

interface CustomList {
  name: string;
  symbols: string[];
  count: number;
}

interface StockData {
  SYMBOL: string;
  DATE1_prev?: string;
  DATE1_today?: string;
  AVG_PRICE_prev?: number;
  AVG_PRICE_today?: number;
  EMA_10Days_today?: number;
  EMA_25Days_today?: number;
  EMA_50Days_today?: number;
  EMA_100Days_today?: number;
  Trigger_10Days_prev?: string;
  Trigger_10Days_today?: string;
  Trigger_25Days_prev?: string;
  Trigger_25Days_today?: string;
  Trigger_50Days_prev?: string;
  Trigger_50Days_today?: string;
  Trigger_100Days_prev?: string;
  Trigger_100Days_today?: string;
}

const CustomListsDashboard: React.FC = () => {
  const navigate = useNavigate();
  
  // State
  const [customLists, setCustomLists] = useState<CustomList[]>([]);
  const [selectedList, setSelectedList] = useState<CustomList | null>(null);
  const [listData, setListData] = useState<StockData[]>([]);
  const [availableSymbols, setAvailableSymbols] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [symbolSearchTerm, setSymbolSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'SYMBOL', direction: 'asc' });
  
  // Dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [addSymbolsDialogOpen, setAddSymbolsDialogOpen] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [selectedSymbolsToAdd, setSelectedSymbolsToAdd] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Expanded list view
  const [expandedLists, setExpandedLists] = useState<Set<string>>(new Set());

  const handleSymbolClick = (symbol: string) => {
    navigate(`/symbol/${symbol}`);
  };

  // Fetch all custom lists
  const fetchCustomLists = async () => {
    setLoading(true);
    try {
      const response = await CustomListService.getAllLists();
      if (response.success && response.lists) {
        setCustomLists(response.lists);
      }
    } catch (err) {
      setError('Failed to load custom lists');
    } finally {
      setLoading(false);
    }
  };

  // Fetch available symbols
  const fetchAvailableSymbols = async () => {
    try {
      const response = await DashboardService.getAvailableSymbols();
      if (response.success && response.symbols) {
        setAvailableSymbols(response.symbols);
      }
    } catch (err) {
      console.error('Failed to fetch available symbols');
    }
  };

  // Fetch dashboard data for a list
  const fetchListData = async (listName: string) => {
    setDataLoading(true);
    try {
      const response = await CustomListService.getListDashboard(listName);
      if (response.success && response.data) {
        setListData(response.data);
      } else {
        setListData([]);
      }
    } catch (err) {
      setError('Failed to load list data');
    } finally {
      setDataLoading(false);
    }
  };

  // Initial fetch
  useEffect(() => {
    fetchCustomLists();
    fetchAvailableSymbols();
  }, []);

  // Create new list
  const handleCreateList = async () => {
    if (!newListName.trim()) return;
    
    try {
      const response = await CustomListService.createList(newListName, []);
      if (response.success) {
        setCreateDialogOpen(false);
        setNewListName('');
        fetchCustomLists();
      } else {
        setError(response.error || 'Failed to create list');
      }
    } catch (err) {
      setError('Failed to create list');
    }
  };

  // Delete a list
  const handleDeleteList = async (listName: string) => {
    if (!confirm(`Are you sure you want to delete "${listName}"?`)) return;
    
    try {
      const response = await CustomListService.deleteList(listName);
      if (response.success) {
        if (selectedList?.name === listName) {
          setSelectedList(null);
          setListData([]);
        }
        fetchCustomLists();
      } else {
        setError(response.error || 'Failed to delete list');
      }
    } catch (err) {
      setError('Failed to delete list');
    }
  };

  // Add symbols to a list
  const handleAddSymbols = async () => {
    if (!selectedList || selectedSymbolsToAdd.length === 0) return;
    
    try {
      const response = await CustomListService.addSymbols(selectedList.name, selectedSymbolsToAdd);
      if (response.success) {
        setAddSymbolsDialogOpen(false);
        setSelectedSymbolsToAdd([]);
        setSymbolSearchTerm('');
        fetchCustomLists();
        if (selectedList) {
          fetchListData(selectedList.name);
        }
      } else {
        setError(response.error || 'Failed to add symbols');
      }
    } catch (err) {
      setError('Failed to add symbols');
    }
  };

  // Remove symbol from a list
  const handleRemoveSymbol = async (listName: string, symbol: string) => {
    try {
      const response = await CustomListService.removeSymbols(listName, [symbol]);
      if (response.success) {
        fetchCustomLists();
        if (selectedList?.name === listName) {
          fetchListData(listName);
        }
      } else {
        setError(response.error || 'Failed to remove symbol');
      }
    } catch (err) {
      setError('Failed to remove symbol');
    }
  };

  // Select a list to view
  const handleSelectList = (list: CustomList) => {
    setSelectedList(list);
    fetchListData(list.name);
  };

  // Toggle list expansion
  const toggleListExpansion = (listName: string) => {
    const newExpanded = new Set(expandedLists);
    if (newExpanded.has(listName)) {
      newExpanded.delete(listName);
    } else {
      newExpanded.add(listName);
    }
    setExpandedLists(newExpanded);
  };

  // Sorting
  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  // Filter and sort data
  const filteredData = useMemo(() => {
    let data = [...listData];
    
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      data = data.filter(item => 
        item.SYMBOL.toLowerCase().includes(term)
      );
    }
    
    // Sort
    data.sort((a, b) => {
      const aVal = a[sortConfig.key as keyof StockData];
      const bVal = b[sortConfig.key as keyof StockData];
      
      if (aVal === null || aVal === undefined) return 1;
      if (bVal === null || bVal === undefined) return -1;
      
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortConfig.direction === 'asc' 
          ? aVal.localeCompare(bVal) 
          : bVal.localeCompare(aVal);
      }
      
      return sortConfig.direction === 'asc' 
        ? Number(aVal) - Number(bVal)
        : Number(bVal) - Number(aVal);
    });
    
    return data;
  }, [listData, searchTerm, sortConfig]);

  // Filter available symbols for adding
  const filteredSymbolsToAdd = useMemo(() => {
    if (!symbolSearchTerm) return availableSymbols.slice(0, 100);
    
    const term = symbolSearchTerm.toUpperCase();
    return availableSymbols
      .filter(s => s.includes(term) && !selectedList?.symbols.includes(s))
      .slice(0, 100);
  }, [availableSymbols, symbolSearchTerm, selectedList]);

  // Get trigger badge
  const getTriggerBadge = (trigger: string | undefined) => {
    if (!trigger) return <Badge variant="outline">N/A</Badge>;
    if (trigger === 'BUY') return <Badge className="bg-green-500">BUY</Badge>;
    if (trigger === 'SELL') return <Badge className="bg-red-500">SELL</Badge>;
    return <Badge variant="outline">{trigger}</Badge>;
  };

  // Check if trigger changed
  const hasTriggerChanged = (prev: string | undefined, curr: string | undefined) => {
    return prev !== curr && prev && curr;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Custom Lists</h1>
          <p className="text-muted-foreground">Create and manage your custom stock watchlists</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={fetchCustomLists}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <FolderPlus className="w-4 h-4 mr-2" />
                Create New List
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Custom List</DialogTitle>
                <DialogDescription>
                  Enter a name for your new custom stock list.
                </DialogDescription>
              </DialogHeader>
              <Input
                placeholder="List name (e.g., My Tech Stocks)"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateList} disabled={!newListName.trim()}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded flex justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lists Panel */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ListPlus className="w-5 h-5" />
              Your Lists ({customLists.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : customLists.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No custom lists yet.</p>
                <p className="text-sm">Create your first list to get started!</p>
              </div>
            ) : (
              customLists.map(list => (
                <div
                  key={list.name}
                  className={`border rounded-lg overflow-hidden transition-all ${
                    selectedList?.name === list.name ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                  }`}
                >
                  <div className="p-3 flex items-center justify-between">
                    <button
                      className="flex-1 text-left"
                      onClick={() => handleSelectList(list)}
                    >
                      <div className="font-medium">{list.name}</div>
                      <div className="text-sm text-muted-foreground">{list.count} symbols</div>
                    </button>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleListExpansion(list.name);
                        }}
                      >
                        {expandedLists.has(list.name) ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-red-500 hover:text-red-700"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteList(list.name);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  {expandedLists.has(list.name) && list.symbols.length > 0 && (
                    <div className="border-t px-3 py-2 bg-muted/30">
                      <div className="flex flex-wrap gap-1">
                        {list.symbols.map(symbol => (
                          <Badge 
                            key={symbol} 
                            variant="secondary" 
                            className="text-xs cursor-pointer hover:bg-primary hover:text-primary-foreground"
                            onClick={() => handleSymbolClick(symbol)}
                          >
                            {symbol}
                            <button
                              className="ml-1 hover:text-red-500"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveSymbol(list.name, symbol);
                              }}
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Data Panel */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>
                  {selectedList ? selectedList.name : 'Select a List'}
                </CardTitle>
                <CardDescription>
                  {selectedList 
                    ? `Viewing ${filteredData.length} of ${selectedList.count} symbols` 
                    : 'Choose a list from the left panel to view data'}
                </CardDescription>
              </div>
              {selectedList && (
                <div className="flex gap-2">
                  <Dialog open={addSymbolsDialogOpen} onOpenChange={setAddSymbolsDialogOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Plus className="w-4 h-4 mr-1" />
                        Add Symbols
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-lg">
                      <DialogHeader>
                        <DialogTitle>Add Symbols to {selectedList.name}</DialogTitle>
                        <DialogDescription>
                          Search and select symbols to add to your list.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4">
                        <div className="relative">
                          <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                          <Input
                            placeholder="Search symbols..."
                            className="pl-10"
                            value={symbolSearchTerm}
                            onChange={(e) => setSymbolSearchTerm(e.target.value)}
                          />
                        </div>
                        {selectedSymbolsToAdd.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {selectedSymbolsToAdd.map(s => (
                              <Badge key={s} variant="default">
                                {s}
                                <button
                                  className="ml-1"
                                  onClick={() => setSelectedSymbolsToAdd(prev => prev.filter(x => x !== s))}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="max-h-60 overflow-y-auto border rounded-md">
                          {filteredSymbolsToAdd.map(symbol => (
                            <button
                              key={symbol}
                              className="w-full px-3 py-2 text-left hover:bg-muted text-sm border-b last:border-b-0"
                              onClick={() => {
                                if (!selectedSymbolsToAdd.includes(symbol)) {
                                  setSelectedSymbolsToAdd(prev => [...prev, symbol]);
                                }
                              }}
                            >
                              {symbol}
                              {selectedSymbolsToAdd.includes(symbol) && (
                                <Badge className="ml-2" variant="secondary">Selected</Badge>
                              )}
                            </button>
                          ))}
                          {filteredSymbolsToAdd.length === 0 && (
                            <div className="p-4 text-center text-muted-foreground">
                              No symbols found
                            </div>
                          )}
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => {
                          setAddSymbolsDialogOpen(false);
                          setSelectedSymbolsToAdd([]);
                          setSymbolSearchTerm('');
                        }}>
                          Cancel
                        </Button>
                        <Button onClick={handleAddSymbols} disabled={selectedSymbolsToAdd.length === 0}>
                          Add {selectedSymbolsToAdd.length} Symbol{selectedSymbolsToAdd.length !== 1 ? 's' : ''}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!selectedList ? (
              <div className="text-center py-16 text-muted-foreground">
                <Eye className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>Select a list to view its dashboard data</p>
              </div>
            ) : dataLoading ? (
              <div className="text-center py-16 text-muted-foreground">Loading data...</div>
            ) : selectedList.count === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <ListPlus className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>This list is empty</p>
                <p className="text-sm">Add some symbols to see their data</p>
              </div>
            ) : (
              <>
                {/* Search */}
                <div className="mb-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Filter symbols..."
                      className="pl-10"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>

                {/* Data Table */}
                <div className="border rounded-md overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>
                          <Button variant="ghost" onClick={() => handleSort('SYMBOL')}>
                            Symbol <ArrowUpDown className="w-4 h-4 ml-1" />
                          </Button>
                        </TableHead>
                        <TableHead>
                          <Button variant="ghost" onClick={() => handleSort('AVG_PRICE_today')}>
                            Price <ArrowUpDown className="w-4 h-4 ml-1" />
                          </Button>
                        </TableHead>
                        <TableHead>10D Trigger</TableHead>
                        <TableHead>25D Trigger</TableHead>
                        <TableHead>50D Trigger</TableHead>
                        <TableHead>100D Trigger</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredData.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No data available
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredData.map((item) => (
                          <TableRow key={item.SYMBOL}>
                            <TableCell>
                              <button
                                onClick={() => handleSymbolClick(item.SYMBOL)}
                                className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {item.SYMBOL}
                              </button>
                            </TableCell>
                            <TableCell>
                              {item.AVG_PRICE_today?.toFixed(2) ?? 'N/A'}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {getTriggerBadge(item.Trigger_10Days_today)}
                                {hasTriggerChanged(item.Trigger_10Days_prev, item.Trigger_10Days_today) && (
                                  item.Trigger_10Days_today === 'BUY' ? (
                                    <TrendingUp className="w-4 h-4 text-green-500" />
                                  ) : (
                                    <TrendingDown className="w-4 h-4 text-red-500" />
                                  )
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {getTriggerBadge(item.Trigger_25Days_today)}
                                {hasTriggerChanged(item.Trigger_25Days_prev, item.Trigger_25Days_today) && (
                                  item.Trigger_25Days_today === 'BUY' ? (
                                    <TrendingUp className="w-4 h-4 text-green-500" />
                                  ) : (
                                    <TrendingDown className="w-4 h-4 text-red-500" />
                                  )
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {getTriggerBadge(item.Trigger_50Days_today)}
                                {hasTriggerChanged(item.Trigger_50Days_prev, item.Trigger_50Days_today) && (
                                  item.Trigger_50Days_today === 'BUY' ? (
                                    <TrendingUp className="w-4 h-4 text-green-500" />
                                  ) : (
                                    <TrendingDown className="w-4 h-4 text-red-500" />
                                  )
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                {getTriggerBadge(item.Trigger_100Days_today)}
                                {hasTriggerChanged(item.Trigger_100Days_prev, item.Trigger_100Days_today) && (
                                  item.Trigger_100Days_today === 'BUY' ? (
                                    <TrendingUp className="w-4 h-4 text-green-500" />
                                  ) : (
                                    <TrendingDown className="w-4 h-4 text-red-500" />
                                  )
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-red-500 hover:text-red-700"
                                onClick={() => handleRemoveSymbol(selectedList.name, item.SYMBOL)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CustomListsDashboard;
