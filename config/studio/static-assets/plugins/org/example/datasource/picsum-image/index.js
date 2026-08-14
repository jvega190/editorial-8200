/**
 * FE2 image data-source plugin — Lorem Picsum absolute URLs.
 *
 * Contract:
 * - Default-exports a PluginDescriptor (do not self-register).
 * - `dataSources` map keys must equal `module.type` and form-definition DS `type`.
 * - Returns `kind: 'asset'` selections with absolute `relativeUrl` (same pattern as S3/WebDAV).
 *
 * Install path:
 *   /config/studio/static-assets/plugins/org/example/datasource/picsum-image/index.js
 *
 * Form-definition record:
 *
 *   <datasource>
 *     <id>picsumImages</id>
 *     <interface>image</interface>
 *     <title>Picsum Images</title>
 *     <type>picsum-image</type>
 *     <plugin>
 *       <pluginId>org.example</pluginId>
 *       <type>datasource</type>
 *       <name>picsum-image</name>
 *       <filename>index.js</filename>
 *     </plugin>
 *     <properties>
 *       <property>
 *         <name>width</name>
 *         <value>800</value>
 *         <type>string</type>
 *       </property>
 *       <property>
 *         <name>height</name>
 *         <value>600</value>
 *         <type>string</type>
 *       </property>
 *     </properties>
 *   </datasource>
 */

const DATA_SOURCE_API_VERSION = 1;
const DS_TYPE = 'picsum-image';

/** Fixed Picsum photo ids — stable URLs for demos. */
const PICSUM_IDS = [10, 11, 15, 28, 29, 37, 48, 54, 65, 83, 96, 101];

function propString(record, name, fallback = '') {
	const value = record?.properties?.[name];
	if (value == null || value === '') return fallback;
	return String(value);
}

function toPositiveInt(value, fallback) {
	const n = Number.parseInt(String(value), 10);
	return Number.isFinite(n) && n > 0 ? n : fallback;
}

function buildCatalog(width, height) {
	return PICSUM_IDS.map((id) => {
		const url = `https://picsum.photos/id/${id}/${width}/${height}`;
		return {
			id,
			label: `Picsum #${id}`,
			url,
			thumbUrl: `https://picsum.photos/id/${id}/200/150`
		};
	});
}

function toAssetSelection(url) {
	return {
		kind: 'asset',
		relativeUrl: url,
		previewUrl: url,
		mimeType: 'image/jpeg',
		fileExtension: 'jpg'
	};
}

function pickRandom(catalog) {
	return catalog[Math.floor(Math.random() * catalog.length)];
}

/**
 * Thumbnail grid dialog using Studio host React + MUI (window.craftercms.libs).
 */
function PicsumBrowseDialog(props) {
	const { onResult, onError, disabled, catalog } = props;
	const React = window.craftercms?.libs?.React;
	const Mui = window.craftercms?.libs?.MaterialUI ?? window.craftercms?.libs?.['@mui/material'];

	if (!React || !Mui) {
		// Host libs unavailable — fall back immediately so the action still works.
		React?.useEffect?.(
			() => {
				try {
					const item = pickRandom(catalog);
					onResult(toAssetSelection(item.url));
				} catch (error) {
					onError(error);
				}
			},
			// eslint-disable-next-line react-hooks/exhaustive-deps
			[]
		);
		return null;
	}

	const { useState } = React;
	const {
		Dialog,
		DialogTitle,
		DialogContent,
		DialogActions,
		Button,
		Typography,
		ImageList,
		ImageListItem,
		ImageListItemBar
	} = Mui;

	const [open, setOpen] = useState(true);

	const closeWith = (selection) => {
		setOpen(false);
		onResult(selection);
	};

	const handleClose = () => closeWith(null);

	const handlePick = (item) => {
		if (disabled) return;
		closeWith(toAssetSelection(item.url));
	};

	const handleRandom = () => {
		if (disabled) return;
		closeWith(toAssetSelection(pickRandom(catalog).url));
	};

	return React.createElement(
		Dialog,
		{ open, onClose: handleClose, fullWidth: true, maxWidth: 'md' },
		React.createElement(DialogTitle, null, 'Picsum images'),
		React.createElement(
			DialogContent,
			{ dividers: true },
			React.createElement(
				Typography,
				{ variant: 'body2', color: 'textSecondary', sx: { mb: 2 } },
				'Select an image from Lorem Picsum (absolute URL stored on the field).'
			),
			React.createElement(
				ImageList,
				{ cols: 4, gap: 8 },
				catalog.map((item) =>
					React.createElement(
						ImageListItem,
						{
							key: item.id,
							sx: {
								cursor: disabled ? 'default' : 'pointer',
								opacity: disabled ? 0.5 : 1,
								'&:hover': disabled ? undefined : { outline: '2px solid', outlineColor: 'primary.main' }
							},
							onClick: () => handlePick(item)
						},
						React.createElement('img', {
							src: item.thumbUrl,
							alt: item.label,
							loading: 'lazy',
							style: { width: '100%', height: 120, objectFit: 'cover' }
						}),
						React.createElement(ImageListItemBar, { title: item.label, subtitle: item.url })
					)
				)
			)
		),
		React.createElement(
			DialogActions,
			null,
			React.createElement(Button, { onClick: handleClose }, 'Cancel'),
			React.createElement(Button, { onClick: handleRandom, disabled, variant: 'contained' }, 'Pick random')
		)
	);
}

const picsumImageDataSourceModule = {
	apiVersion: DATA_SOURCE_API_VERSION,
	type: DS_TYPE,
	interfaces: ['image'],
	capabilities: ['browse'],
	create({ record }) {
		const width = toPositiveInt(propString(record, 'width', '800'), 800);
		const height = toPositiveInt(propString(record, 'height', '600'), 600);
		const catalog = buildCatalog(width, height);

		return {
			id: record.id,
			type: DS_TYPE,
			title: record.title,
			interfaces: ['image'],
			capabilities: ['browse'],
			getActions() {
				return [
					{
						id: 'browse',
						kind: 'browse',
						label: `Browse - ${record.title}`,
						meta: { width, height },
						/**
						 * Used when the action is invoked without a Dialog (e.g. grouped browse).
						 * Picks a random catalog image so ImagePicker still gets a selection.
						 */
						async run() {
							return toAssetSelection(pickRandom(catalog).url);
						},
						/**
						 * Preferred path: the grouped actions menu mounts this Dialog on click.
						 */
						Dialog: function PicsumImageDialog(dialogProps) {
							return PicsumBrowseDialog({ ...dialogProps, catalog });
						}
					},
					{
						id: 'random',
						kind: 'random',
						label: `Random - ${record.title}`,
						async run() {
							return toAssetSelection(pickRandom(catalog).url);
						}
					}
				];
			}
		};
	}
};

const plugin = {
	/** Runtime registry identity — not the same as form-definition locator `pluginId`. */
	id: 'org.example.picsum-image-datasource',
	dataSources: {
		[DS_TYPE]: picsumImageDataSourceModule
	}
};

export default plugin;
