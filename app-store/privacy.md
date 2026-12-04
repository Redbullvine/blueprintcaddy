# Blueprint Caddy privacy review and policy draft

## Source review and proposed App Store answers

| Data or capability | Existing behavior in the reviewed source | Release verification |
| --- | --- | --- |
| Model geometry, title, sketch and reference images | Studio uses browser-local IndexedDB for drafts. Editable files include project geometry and reference images. | Verify the native data store, app update behavior and device backup settings. |
| Ring templates | Templates saved by the user use local browser storage. | Verify the native origin and persistence across an update. |
| Photos, drawings and exports | Studio, Photo to Sketch, and legacy sketch and DXF tools process selected files locally. The source uses local asset requests. | Use scoped system pickers. Test with network disabled and verify any camera trigger and permission text if that workflow ships. |
| Accounts, advertising, analytics and tracking | No account, ads, tracking integration or analytics SDK appears in the reviewed application source. | Inspect the generated app, added native plugins, outbound connections and Privacy Report before answering. |
| External services | Hosted pages receive standard web requests. A user can choose to share or store exported files using another app or service. | Check the final app’s external links and hosting logs separately. Confirm scope and wording for the web privacy notice. |

The draft App Store answer is **Data Not Collected** only if the shipped build and SDKs transmit no app data that the developer or a partner can access under Apple’s definition. Verify the native privacy manifests, including any required-reason APIs used by native integrations. Use Xcode’s archive privacy report after adding plugins. Gather the final support email and policy URL before entering any App Store Connect information.

## Public policy draft

**Blueprint Caddy privacy policy**
Effective date and Fatanett, LLC privacy contact to be confirmed before publication.

Blueprint Caddy uses the files you select to build, edit, and export models and drawings. The Studio stores draft projects and ring templates locally so you can return to them. Drafts saved in a browser belong to that browser profile, and drafts saved in the iPhone or iPad app belong to that app’s storage. A shared browser profile can access its local drafts. You can save an editable project file to move it yourself.

The current editor processes geometry, reference images, sketches, and photos on your device. Blueprint Caddy does not require a user account. If you choose to share or export a file, the destination you select, such as Files or a cloud storage provider, handles the copy under its own policies. Project files may include any reference images saved with the model.

You can remove browser drafts by clearing the site’s storage for that browser profile. Deleting the installed app removes its local data on the device. Files you have exported may still be stored in Files, with another service, or in backups. Save a copy of any project you want to keep before removing local data.

If you contact Fatanett for support, we use the information you send to reply and troubleshoot. Please leave private images and project files out of the initial support request.

[Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) · [Apple privacy manifests](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files/)
