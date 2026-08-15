import { useState, useEffect } from 'react';
import { fileUploadService, type DashboardData } from '@/services/fileUploadService';
import { useToast } from '@/hooks/use-toast';

export const useDashboardData = () => {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const response = await fileUploadService.getDashboardData();
      
      if (response.success && response.data) {
        setDashboardData(response.data);
        setError(null);
      } else {
        setError(response.error || 'Failed to fetch dashboard data');
        toast({
          title: "Error",
          description: response.error || 'Failed to fetch dashboard data',
          variant: "destructive",
        });
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(errorMessage);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  return {
    dashboardData,
    loading,
    error,
    refetch: fetchDashboardData
  };
};
