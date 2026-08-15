import { useState, useEffect, useCallback } from "react";
import { Upload, FileText, AlertCircle, Loader2, CheckCircle, TrendingUp, RefreshCw, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { fileUploadService, type ProcessingStatus, type BackgroundUploadResponse } from "@/services/fileUploadService";

export default function UploadPageEnhanced() {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<ProcessingStatus | null>(null);
  const [isPolling, setIsPolling] = useState(false);
  const { toast } = useToast();

  // Poll processing status
  const pollProcessingStatus = useCallback(async () => {
    try {
      const response = await fileUploadService.getProcessingStatus();
      if (response.success && response.data) {
        setProcessingStatus(response.data);
        
        // If processing is complete, stop polling and refresh data
        if (response.data.status === 'completed') {
          setIsPolling(false);
          toast({
            title: "Processing Complete!",
            description: response.data.message,
          });
          
          // Auto-refresh the page after a short delay
          setTimeout(() => {
            window.location.reload();
          }, 2000);
        } else if (response.data.status === 'error') {
          setIsPolling(false);
          toast({
            title: "Processing Failed",
            description: response.data.error || "Unknown error occurred",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      console.error('Error polling status:', error);
    }
  }, [toast]);

  // Start polling when processing begins
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPolling) {
      interval = setInterval(pollProcessingStatus, 2000); // Poll every 2 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPolling, pollProcessingStatus]);

  // Check initial processing status
  useEffect(() => {
    const checkInitialStatus = async () => {
      const response = await fileUploadService.getProcessingStatus();
      if (response.success && response.data) {
        setProcessingStatus(response.data);
        if (response.data.status === 'processing') {
          setIsPolling(true);
        }
      }
    };
    checkInitialStatus();
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const files = Array.from(e.dataTransfer.files);
      setSelectedFiles(prev => [...prev, ...files]);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...files]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const clearFiles = () => {
    setSelectedFiles([]);
  };

  const uploadAndProcess = async () => {
    if (selectedFiles.length === 0) {
      toast({
        title: "No files selected",
        description: "Please select files to upload",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    
    try {
      const response: BackgroundUploadResponse = await fileUploadService.uploadFilesBackground(selectedFiles);
      
      if (response.success) {
        toast({
          title: "Upload Started",
          description: response.message,
        });
        
        // Clear selected files
        setSelectedFiles([]);
        
        // Start polling for status
        setIsPolling(true);
        
        // Get initial status
        setTimeout(() => {
          pollProcessingStatus();
        }, 1000);
        
      } else {
        toast({
          title: "Upload failed",
          description: response.error,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Upload error",
        description: "Failed to upload files",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const resetProcessing = async () => {
    try {
      await fileUploadService.resetProcessingStatus();
      setProcessingStatus(null);
      setIsPolling(false);
      toast({
        title: "Processing Reset",
        description: "Processing status has been reset",
      });
    } catch (error) {
      toast({
        title: "Reset Failed",
        description: "Failed to reset processing status",
        variant: "destructive",
      });
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'idle': return 'bg-gray-500';
      case 'processing': return 'bg-blue-500';
      case 'completed': return 'bg-green-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Enhanced File Upload</h1>
          <p className="text-muted-foreground">Upload multiple CSV files for background processing with live progress tracking</p>
        </div>
      </div>

      {/* Processing Status Card */}
      {processingStatus && processingStatus.status !== 'idle' && (
        <Card className="border-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                {processingStatus.status === 'processing' && <Loader2 className="h-5 w-5 animate-spin" />}
                {processingStatus.status === 'completed' && <CheckCircle className="h-5 w-5 text-green-500" />}
                {processingStatus.status === 'error' && <AlertCircle className="h-5 w-5 text-red-500" />}
                Processing Status
              </CardTitle>
              <div className="flex items-center gap-2">
                <Badge className={`${getStatusColor(processingStatus.status)} text-white`}>
                  {processingStatus.status.toUpperCase()}
                </Badge>
                {processingStatus.status === 'error' && (
                  <Button variant="outline" size="sm" onClick={resetProcessing}>
                    <RefreshCw className="h-4 w-4 mr-1" />
                    Reset
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>{processingStatus.message}</span>
                <span>{Math.round(processingStatus.progress)}%</span>
              </div>
              <Progress value={processingStatus.progress} className="w-full" />
            </div>
            
            {processingStatus.current_file && (
              <div className="text-sm text-muted-foreground">
                Current: {processingStatus.current_file}
              </div>
            )}
            
            {processingStatus.total_files > 0 && (
              <div className="text-sm text-muted-foreground">
                Progress: {processingStatus.files_processed} / {processingStatus.total_files} files
              </div>
            )}
            
            {processingStatus.error && (
              <div className="text-sm text-red-600 bg-red-50 p-2 rounded">
                Error: {processingStatus.error}
              </div>
            )}
            
            {processingStatus.completed_at && (
              <div className="text-sm text-green-600">
                Completed at: {new Date(processingStatus.completed_at).toLocaleString()}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* File Upload Card */}
      <Card className="border-dashed border-2 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Multiple File Upload
          </CardTitle>
          <CardDescription>
            Drag and drop multiple files here or click to browse (CSV files recommended)
            <br />
            <span className="text-primary font-medium">Files will be processed automatically in the background!</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
              dragActive 
                ? "border-primary bg-primary/5" 
                : "border-border hover:border-primary/50"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <div className="flex flex-col items-center gap-4">
              <Upload className="h-12 w-12 text-muted-foreground" />
              <div>
                <p className="text-lg font-medium">Drop files here or click to browse</p>
                <p className="text-sm text-muted-foreground">Supports CSV, Excel, and JSON files</p>
              </div>
              <input
                type="file"
                multiple
                accept=".csv,.xlsx,.xls,.json"
                onChange={handleFileInput}
                className="hidden"
                id="file-upload"
              />
              <Button asChild variant="outline">
                <label htmlFor="file-upload" className="cursor-pointer">
                  Select Files
                </label>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Selected Files */}
      {selectedFiles.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Selected Files ({selectedFiles.length})</CardTitle>
              <Button variant="outline" size="sm" onClick={clearFiles}>
                <X className="h-4 w-4 mr-1" />
                Clear All
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {selectedFiles.map((file, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-blue-500" />
                    <div>
                      <p className="font-medium">{file.name}</p>
                      <p className="text-sm text-muted-foreground">{formatFileSize(file.size)}</p>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => removeFile(index)}
                    className="text-red-500 hover:text-red-700"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            
            <div className="mt-4 pt-4 border-t">
              <Button 
                onClick={uploadAndProcess} 
                disabled={uploading || (processingStatus?.status === 'processing')}
                className="w-full"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <TrendingUp className="h-4 w-4 mr-2" />
                    Upload & Process in Background
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instructions Card */}
      <Card>
        <CardHeader>
          <CardTitle>How It Works</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">1</div>
            <div>
              <p className="font-medium">Select Multiple Files</p>
              <p className="text-sm text-muted-foreground">Choose CSV files containing trading data</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">2</div>
            <div>
              <p className="font-medium">Background Processing</p>
              <p className="text-sm text-muted-foreground">Files are uploaded and processed automatically with EMA calculations</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">3</div>
            <div>
              <p className="font-medium">Live Progress Updates</p>
              <p className="text-sm text-muted-foreground">Monitor progress in real-time and get notified when complete</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">4</div>
            <div>
              <p className="font-medium">Auto Refresh</p>
              <p className="text-sm text-muted-foreground">Page automatically refreshes when processing is complete</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
