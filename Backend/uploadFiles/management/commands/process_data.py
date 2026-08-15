from django.core.management.base import BaseCommand
from uploadFiles.data_processing import DataProcessor


class Command(BaseCommand):
    help = 'Process stock market data and generate all dashboards'

    def add_arguments(self, parser):
        parser.add_argument(
            '--full',
            action='store_true',
            help='Run full pipeline including data combination',
        )
        parser.add_argument(
            '--trigger-only',
            action='store_true',
            help='Generate trigger dashboards only',
        )
        parser.add_argument(
            '--etf',
            action='store_true',
            help='Generate ETF dashboard',
        )

    def handle(self, *args, **options):
        processor = DataProcessor()

        if options['full']:
            self.stdout.write(self.style.SUCCESS('Starting full data processing pipeline...'))
            processor.run_full_pipeline()
            self.stdout.write(self.style.SUCCESS('✅ Full pipeline completed!'))
        elif options['trigger_only']:
            self.stdout.write(self.style.SUCCESS('Generating trigger dashboards...'))
            processor.create_trigger_dashboards()
            self.stdout.write(self.style.SUCCESS('✅ Trigger dashboards completed!'))
        elif options['etf']:
            self.stdout.write(self.style.SUCCESS('Generating ETF dashboard...'))
            processor.create_etf_dashboard()
            self.stdout.write(self.style.SUCCESS('✅ ETF dashboard completed!'))
        else:
            self.stdout.write(self.style.SUCCESS('Running default data processing...'))
            processor.run_full_pipeline()
            self.stdout.write(self.style.SUCCESS('✅ Processing completed!'))
