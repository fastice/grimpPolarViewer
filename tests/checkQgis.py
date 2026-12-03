"""Load a QGIS project (.qgs) or layer definition (.qlr) saved by the viewer in PyQGIS and print, as JSON,
its layers: name, validity, CRS, renderer type, temporal range, checked state, and the group names; and the project's time range and step.

    PYTHONPATH=<qgis>/share/qgis/python <qgis>/bin/python3 checkQgis.py file.qgs|file.qlr
"""
import json
import os
import sys

qgisPrefix = os.environ.get('QGIS_PREFIX', '/home/ian/miniforge3/envs/qgis')
os.environ['QT_QPA_PLATFORM'] = 'offscreen'
os.environ.setdefault('QGIS_PREFIX_PATH', qgisPrefix)
sys.path.insert(0, f'{qgisPrefix}/share/qgis/python')
from qgis.core import QgsApplication, QgsProject, QgsLayerDefinition, QgsUnitTypes  # noqa: E402

app = QgsApplication([], False)
app.setPrefixPath(qgisPrefix, True)
app.initQgis()
path, project = sys.argv[1], QgsProject.instance()
if path.endswith('.qlr'):
    ok = QgsLayerDefinition.loadLayerDefinition(path, project, project.layerTreeRoot())[0]
else:
    ok = project.read(path)
root = project.layerTreeRoot()
layers = []
for node in root.findLayers():
    lyr = node.layer()
    tp = lyr.temporalProperties()
    rng = tp.fixedTemporalRange()
    layers.append({'name': lyr.name(), 'valid': lyr.isValid(), 'crs': lyr.crs().authid(), 'renderer': lyr.renderer().type() if lyr.renderer() else None,
                   'temporal': tp.isActive(), 'start': rng.begin().toString('yyyy-MM-dd'), 'end': rng.end().toString('yyyy-MM-dd'),
                   'checked': node.itemVisibilityChecked(), 'group': node.parent().name(), 'source': lyr.source()})
print(json.dumps({'ok': ok, 'crs': project.crs().authid(), 'groups': [g.name() for g in root.findGroups(True)], 'layers': layers,
                  'abstract': project.metadata().abstract(), 'extent': project.viewSettings().defaultViewExtent().toString(0) if not path.endswith('.qlr') else '',
                  'time': {'start': project.timeSettings().temporalRange().begin().toString('yyyy-MM-dd'), 'end': project.timeSettings().temporalRange().end().toString('yyyy-MM-dd'),
                           'step': project.timeSettings().timeStep(), 'unit': QgsUnitTypes.encodeUnit(project.timeSettings().timeStepUnit())}}))
sys.stdout.flush()
os._exit(0)  # exitQgis can segfault in this install after the output is out
