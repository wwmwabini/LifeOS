import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('bible_study', '0002_seizethedaysettings_dailystudycheck_and_more')]

    operations = [
        migrations.AddField(
            model_name='studyquestion',
            name='linked_study',
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name='research_questions',
                to='bible_study.studysession',
            ),
        ),
    ]
