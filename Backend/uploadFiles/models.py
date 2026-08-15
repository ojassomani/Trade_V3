from django.db import models
from django.utils import timezone

class UploadedFile(models.Model):
    """Model to track uploaded files"""
    
    FILE_TYPES = [
        ('csv', 'CSV'),
        ('json', 'JSON'),
        ('xlsx', 'Excel (XLSX)'),
        ('xls', 'Excel (XLS)'),
    ]
    
    STATUS_CHOICES = [
        ('uploaded', 'Uploaded'),
        ('processing', 'Processing'),
        ('processed', 'Processed'),
        ('error', 'Error'),
    ]
    
    original_name = models.CharField(max_length=255)
    saved_name = models.CharField(max_length=255)
    file_path = models.CharField(max_length=500)
    file_type = models.CharField(max_length=10, choices=FILE_TYPES)
    file_size = models.PositiveIntegerField()  # Size in bytes
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='uploaded')
    
    # File analysis data (stored as JSON)
    rows_count = models.PositiveIntegerField(null=True, blank=True)
    columns_count = models.PositiveIntegerField(null=True, blank=True)
    column_names = models.JSONField(null=True, blank=True)
    data_types = models.JSONField(null=True, blank=True)
    missing_values = models.JSONField(null=True, blank=True)
    
    # Timestamps
    uploaded_at = models.DateTimeField(default=timezone.now)
    processed_at = models.DateTimeField(null=True, blank=True)
    
    class Meta:
        ordering = ['-uploaded_at']
    
    def __str__(self):
        return f"{self.original_name} ({self.status})"
    
    @property
    def file_size_mb(self):
        """Return file size in MB"""
        return round(self.file_size / (1024 * 1024), 2)
    
    @property
    def file_size_kb(self):
        """Return file size in KB"""
        return round(self.file_size / 1024, 2)
