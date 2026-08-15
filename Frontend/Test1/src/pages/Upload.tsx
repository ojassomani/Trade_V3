import { useState } from "react";
import { Upload, FileText, AlertCircle, Loader2, CheckCircle, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/SearchBar";
import { useToast } from "@/hooks/use-toast";
import { fileUploadService, type UploadedFile, type FileAnalysis, type TradingProcessingSummary } from "@/services/fileUploadService";

interface ProcessedFile extends UploadedFile {
  processing?: boolean;
  analysis?: FileAnalysis;
  tradingProcessing?: boolean;
  tradingSummary?: TradingProcessingSummary;
}

export default function UploadPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<ProcessedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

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
      await uploadFiles(files);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const files = Array.from(e.target.files);
      await uploadFiles(files);
    }
  };

  const uploadFiles = async (files: File[]) => {
    setUploading(true);
    
    try {
      const response = await fileUploadService.uploadFiles(files);
      
      if (response.success && response.data) {
        setUploadedFiles(prev => [...prev, ...response.data!]);
        toast({
          title: "Files uploaded successfully",
          description: response.message,
        });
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

  const processFile = async (file: ProcessedFile) => {
    // Update file status to processing
    setUploadedFiles(prev => 
      prev.map(f => f.path === file.path ? { ...f, processing: true } : f)
    );

    try {
      const response = await fileUploadService.processFile(file.path);
      
      if (response.success && response.data) {
        setUploadedFiles(prev => 
          prev.map(f => 
            f.path === file.path 
              ? { ...f, processing: false, analysis: response.data! }
              : f
          )
        );
        
        toast({
          title: "File processed",
          description: `Analyzed ${response.data.rows} rows and ${response.data.columns} columns`,
        });
      } else {
        setUploadedFiles(prev => 
          prev.map(f => f.path === file.path ? { ...f, processing: false } : f)
        );
        
        toast({
          title: "Processing failed",
          description: response.error,
          variant: "destructive",
        });
      }
    } catch (error) {
      setUploadedFiles(prev => 
        prev.map(f => f.path === file.path ? { ...f, processing: false } : f)
      );
      
      toast({
        title: "Processing error",
        description: "Failed to process file",
        variant: "destructive",
      });
    }
  };

  const processTradingStrategy = async (file: ProcessedFile) => {
    // Update file status to trading processing
    setUploadedFiles(prev => 
      prev.map(f => f.path === file.path ? { ...f, tradingProcessing: true } : f)
    );

    try {
      const response = await fileUploadService.processTradingStrategy();
      
      if (response.success && response.data) {
        setUploadedFiles(prev => 
          prev.map(f => 
            f.path === file.path 
              ? { ...f, tradingProcessing: false }
              : f
          )
        );
        
        toast({
          title: "Trading strategy applied",
          description: `Processed ${response.data.all_symbols} symbols, ${response.data.triggered_symbols} with trigger changes`,
        });
      } else {
        setUploadedFiles(prev => 
          prev.map(f => f.path === file.path ? { ...f, tradingProcessing: false } : f)
        );
        
        toast({
          title: "Trading processing failed",
          description: response.error,
          variant: "destructive",
        });
      }
    } catch (error) {
      setUploadedFiles(prev => 
        prev.map(f => f.path === file.path ? { ...f, tradingProcessing: false } : f)
      );
      
      toast({
        title: "Trading processing error",
        description: "Failed to apply trading strategy",
        variant: "destructive",
      });
    }
  };

  const filteredFiles = uploadedFiles.filter(file =>
    file.original_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Upload Files</h1>
          <p className="text-muted-foreground">Upload CSV files to the Strategy/File folder - files are automatically processed with EMA calculations and dashboard updates</p>
        </div>
        <SearchBar
          placeholder="Search uploaded files..."
          value={searchTerm}
          onChange={setSearchTerm}
        />
      </div>

      <Card className="border-dashed border-2 border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            File Upload
          </CardTitle>
          <CardDescription>
            Drag and drop files here or click to browse (CSV, JSON, Excel files)
            <br />
            <span className="text-primary font-medium">Files uploaded to Strategy/File folder will be instantly processed with EMA calculations!</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className={`relative p-8 rounded-lg border-2 border-dashed transition-colors ${
              dragActive 
                ? "border-primary bg-primary/5" 
                : "border-border hover:border-primary/50"
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <div className="text-center">
              {uploading ? (
                <Loader2 className="mx-auto h-12 w-12 text-primary animate-spin mb-4" />
              ) : (
                <Upload className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
              )}
              <p className="text-lg font-medium mb-2">
                {uploading ? "Uploading files..." : "Drop files here"}
              </p>
              <p className="text-muted-foreground mb-4">
                Support for CSV, JSON, Excel files
              </p>
              <input
                type="file"
                multiple
                accept=".csv,.json,.xlsx,.xls"
                onChange={handleFileInput}
                disabled={uploading}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              />
              <Button variant="outline" disabled={uploading}>
                {uploading ? "Uploading..." : "Browse Files"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {uploadedFiles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Uploaded Files ({uploadedFiles.length})</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {filteredFiles.map((file, index) => (
                <div key={index} className="flex items-center gap-3 p-3 bg-muted rounded-lg">
                  <FileText className="h-4 w-4 text-primary" />
                  <div className="flex-1">
                    <p className="font-medium">{file.original_name}</p>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>{(file.size / 1024).toFixed(1)} KB</span>
                      {file.analysis && (
                        <>
                          <span>•</span>
                          <span>{file.analysis.rows} rows</span>
                          <span>•</span>
                          <span>{file.analysis.columns} columns</span>
                        </>
                      )}
                      {file.tradingSummary && (
                        <>
                          <span>•</span>
                          <span>{file.tradingSummary.symbols_count} symbols</span>
                          <span>•</span>
                          <span>EMAs & Triggers</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {file.analysis ? (
                      <CheckCircle className="h-4 w-4 text-green-500" />
                    ) : file.processing ? (
                      <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    ) : (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => processFile(file)}
                        disabled={file.processing}
                      >
                        Analyze
                      </Button>
                    )}
                    
                    {/* Trading Strategy Processing Button */}
                    {file.analysis && (
                      file.tradingSummary ? (
                        <div className="flex items-center gap-1 text-green-600">
                          <TrendingUp className="h-4 w-4" />
                          <span className="text-xs">Processed</span>
                        </div>
                      ) : file.tradingProcessing ? (
                        <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                      ) : (
                        <Button 
                          variant="default" 
                          size="sm"
                          onClick={() => processTradingStrategy(file)}
                          disabled={file.tradingProcessing}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          <TrendingUp className="h-4 w-4 mr-1" />
                          Apply Strategy
                        </Button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {uploadedFiles.length === 0 && !uploading && (
        <Card>
          <CardContent className="p-8 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-2">No files uploaded yet</p>
            <p className="text-muted-foreground">
              Upload your first file to get started with data processing
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}