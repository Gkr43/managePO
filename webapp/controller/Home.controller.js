sap.ui.define([
  "invictusbs/ui5/inventory/manage/purchaseorder/controller/BaseController",
  "sap/m/MessageBox",
  "sap/m/Dialog",
  "jquery.sap.global",
  "sap/ui/core/Fragment",
  "sap/ui/core/mvc/Controller",
  "sap/ui/model/json/JSONModel",
  "invictusbs/ui5/inventory/manage/purchaseorder/util/SetUrl",
  "sap/ui/model/Filter"
], function (
  BaseController,
  MessageBox,
  Dialog,
  jQuery,
  Fragment,
  Controller,
  JSONModel,
  SetUrl,
  Filter
) {
  "use strict";

  return BaseController.extend("invictusbs.ui5.inventory.manage.purchaseorder.controller.Home", {




    onInit: function (oEvent) {

      var oViewModel = new sap.ui.model.json.JSONModel({
        pageTitle: "Purchase Order Request",
        //displayMode: false,
        //editMode: false,
        screenState: "INITIAL",
        searchTerm: "",
        lockedPoNumber: "",
        userSite: ""

      });
      this.getView().setModel(oViewModel, "viewModel");

      if (!this.getView().getModel("poDisplay")) {
        var oPOModel = new sap.ui.model.json.JSONModel({
          // In onInit and onCreateDocument, wherever poDisplay is initialized/reset:
          header: {
            purchaseOrder: "",
            docType: "",
            supplier: "",
            supplierDesc: "",
            destSite: "",
            destSiteDesc: "",
            compCode: "",
            purchOrg: "",
            purchGroup: "",
            createdBy: "",
            creationDate: null,
            hasReturnItems: false,
            isReturn: false

          },
          lineItems: [],
          history: [],
          attachments: []
        });
        this.getView().setModel(oPOModel, "poDisplay");
      }

      // this.getView().addEventDelegate({
      //   onBeforeShow: jQuery.proxy(function (oEvent) {
      //     this.onBeforeShow(oEvent);
      //   }, this)
      // });

      this._loadDocumentTypes();
      this._loadSupplySites();
      this._loadReasonsForOrdering();

      var oThis = this;

      this._loadUserSite().then(function (sSite) {

        // Keep it for later (used by Create Document).
        oViewModel.setProperty("/userSite", sSite);

        // Also show it in the header right now (initial screen).
        var oPODisplay = oThis.getView().getModel("poDisplay");
        oPODisplay.setProperty("/header/destSite", sSite);
        oPODisplay.setProperty("/header/destSiteDesc", oThis._lookupSiteDesc(sSite));

      }, function (sMsg) {
        sap.m.MessageBox.error(sMsg);
      });

    },
    _loadDocumentTypes: function () {

      var oThis = this;
      var oView = this.getView();
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      if (!oView.getModel("docTypes")) {
        oView.setModel(new sap.ui.model.json.JSONModel({ results: [] }), "docTypes");
      }

      if (!oPOModel) {
        setTimeout(function () { oThis._loadDocumentTypes(); }, 300);
        return;
      }

      var oDocTypesModel = oView.getModel("docTypes");

      // Business restriction: only these document types are allowed to be
      // selected in this app, even though VHDocumentTypeSet may return more.
      var aAllowedDocTypes = ["NB", "ZICC", "ZIS"];

      oPOModel.read("/VHDocumentTypeSet", {
        success: function (oData) {

          var aResults = (oData && oData.results) || [];

          // var aFiltered = aResults.filter(function (oRow) {
          //   return aAllowedDocTypes.indexOf((oRow.Key || "").trim()) !== -1;
          // });

          // oDocTypesModel.setProperty("/results", aFiltered);
          var aFiltered = aResults.filter(function (oRow) {
            return aAllowedDocTypes.indexOf((oRow.Key || "").trim()) !== -1;
          });

          oDocTypesModel.setProperty("/results", aFiltered);

          // Keep every type from SAP so a PO with another type (e.g. ZCS)
          // can still be shown with the correct text.
          oThis._aAllDocTypes = aResults;
          oThis._aAllowedDocTypes = aFiltered;

        },
        error: function (oError) {
          console.log("Could not load VHDocumentTypeSet.", oError);
        }
      });

    },

    // _loadDocumentTypes: function () {

    //   var oThis = this;
    //   var oView = this.getView();
    //   var oPOModel = this.getOwnerComponent().getModel("poModel");

    //   if (!oView.getModel("docTypes")) {
    //     oView.setModel(new sap.ui.model.json.JSONModel({ results: [] }), "docTypes");
    //   }

    //   if (!oPOModel) {
    //     // Model not attached to the component yet - try again shortly
    //     // instead of silently giving up.
    //     setTimeout(function () { oThis._loadDocumentTypes(); }, 300);
    //     return;
    //   }

    //   var oDocTypesModel = oView.getModel("docTypes");

    //   oPOModel.read("/VHDocumentTypeSet", {
    //     success: function (oData) {
    //       var aResults = (oData && oData.results) || [];
    //       oDocTypesModel.setProperty("/results", aResults);
    //     },
    //     error: function (oError) {
    //       console.log("Could not load VHDocumentTypeSet.", oError);
    //     }
    //   });

    // },
    onSrcSiteValueHelp: function (oEvent) {

      var oView = this.getView();

      if (!this._oSrcSiteDialog) {

        this._oSrcSiteDialog = new sap.m.SelectDialog({
          title: "Select Supplier / DC / Plant",
          items: {
            path: "sites>/results",
            template: new sap.m.StandardListItem({
              title: "{sites>supplySite}",
              description: "{sites>supplySiteDesc}"
            })
          },
          search: function (oEvt) {
            var sValue = oEvt.getParameter("value");
            var oFilter = new sap.ui.model.Filter({
              filters: [
                new sap.ui.model.Filter("supplySite", sap.ui.model.FilterOperator.Contains, sValue),
                new sap.ui.model.Filter("supplySiteDesc", sap.ui.model.FilterOperator.Contains, sValue)
              ],
              and: false
            });
            oEvt.getSource().getBinding("items").filter([oFilter]);
          },
          confirm: function (oEvt) {

            var oSelectedItem = oEvt.getParameter("selectedItem");
            if (!oSelectedItem) { return; }

            var oData = oSelectedItem.getBindingContext("sites").getObject();
            var oPODisplay = oView.getModel("poDisplay");

            oPODisplay.setProperty("/header/supplier", oData.supplySite);
            oPODisplay.setProperty("/header/supplierDesc", oData.supplySiteDesc);

          }
        });

        oView.addDependent(this._oSrcSiteDialog);
        this._oSrcSiteDialog.setModel(oView.getModel("sites"), "sites");

      }

      this._oSrcSiteDialog.open();

    },

    onDestSiteValueHelp: function (oEvent) {

      var oView = this.getView();

      if (!this._oDestSiteDialog) {

        this._oDestSiteDialog = new sap.m.SelectDialog({
          title: "Select Destination Site",
          items: {
            path: "sites>/results",
            template: new sap.m.StandardListItem({
              title: "{sites>site}",
              description: "{sites>siteDesciption}"
            })
          },
          search: function (oEvt) {
            var sValue = oEvt.getParameter("value");
            var oFilter = new sap.ui.model.Filter({
              filters: [
                new sap.ui.model.Filter("site", sap.ui.model.FilterOperator.Contains, sValue),
                new sap.ui.model.Filter("siteDesciption", sap.ui.model.FilterOperator.Contains, sValue)
              ],
              and: false
            });
            oEvt.getSource().getBinding("items").filter([oFilter]);
          },
          confirm: function (oEvt) {

            var oSelectedItem = oEvt.getParameter("selectedItem");
            if (!oSelectedItem) { return; }

            var oData = oSelectedItem.getBindingContext("sites").getObject();
            var oPODisplay = oView.getModel("poDisplay");

            oPODisplay.setProperty("/header/destSite", oData.site);
            oPODisplay.setProperty("/header/destSiteDesc", oData.siteDesciption);

          }
        });

        oView.addDependent(this._oDestSiteDialog);
        this._oDestSiteDialog.setModel(oView.getModel("sites"), "sites");

      }

      this._oDestSiteDialog.open();

    },
    _loadReasonsForOrdering: function () {

      var oThis = this;
      var oView = this.getView();
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      if (!oView.getModel("reasons")) {
        oView.setModel(new sap.ui.model.json.JSONModel({ results: [] }), "reasons");
      }

      if (!oPOModel) {
        // Model not attached to the component yet - try again shortly
        // instead of silently giving up.
        setTimeout(function () { oThis._loadReasonsForOrdering(); }, 300);
        return;
      }

      var oReasonsModel = oView.getModel("reasons");

      oPOModel.read("/VHReasonsForOrderingSet", {
        success: function (oData) {

          var aResults = (oData && oData.results) || [];
          aResults.unshift({ Key: "", Value: "Select reason if applicable..." });

          oReasonsModel.setProperty("/results", aResults);

        },
        error: function (oError) {
          console.log("Could not load VHReasonsForOrderingSet.", oError);
        }
      });

    },
    _loadArticleList: function (sSearchTerm) {

      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      this._iArticleSearchToken = (this._iArticleSearchToken || 0) + 1;
      var iThisToken = this._iArticleSearchToken;


      var oExistingArtList = oView.getModel("artList");
      if (oExistingArtList) {
        oExistingArtList.setProperty("/results", []);
      }

      return new Promise(function (resolve, reject) {

        var oArticleModel = oThis.getOwnerComponent().getModel("articleModel");

        if (!oArticleModel) {
          reject("articleModel is not configured - check manifest.json models section.");
          return;
        }

        var oPODisplay = oView.getModel("poDisplay");
        var srcSite = oPODisplay.getProperty("/header/supplier");
        var destSite = oPODisplay.getProperty("/header/destSite");
        var sSiteCode = srcSite + "|" + destSite + "|STRF";

        var aFilters = [
          new Filter("userId", sap.ui.model.FilterOperator.EQ, ""),
          new Filter("search", sap.ui.model.FilterOperator.EQ, sSearchTerm),
          new Filter("site", sap.ui.model.FilterOperator.EQ, sSiteCode)
        ];

        console.log("Issuing read to /ArticelListSet with filters:", aFilters, "URL params:", sSearchTerm, sSiteCode);

        oArticleModel.read("/ArticelListSet", {
          filters: aFilters,
          success: function (oData) {

            // A newer search has already started - ignore this stale result.
            if (iThisToken !== oThis._iArticleSearchToken) {
              return;
            }

            var aResults = (oData && oData.results) || [];
            if (!aResults.length) {
              reject("No articles found for this search/site combination.");
              return;
            }
            var oArtListJson = new sap.ui.model.json.JSONModel({ results: aResults });
            oCore.setModel(oArtListJson, "artList");
            oView.setModel(oArtListJson, "artList");
            resolve();

          },
          error: function (oError) {

            if (iThisToken !== oThis._iArticleSearchToken) {
              return;
            }

            reject("Service call failed: " + (oError && oError.message));

          }
        });

      });

    },
    /**
 * GET /GetUserSite - returns the logged-in user's site, e.g. "H001".
 * Retries if poModel is not attached to the component yet.
 */
    _loadUserSite: function () {

      var oThis = this;
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      return new Promise(function (resolve, reject) {

        if (!oPOModel) {
          setTimeout(function () {
            oThis._loadUserSite().then(resolve, reject);
          }, 300);
          return;
        }

        oPOModel.callFunction("/GetUserSite", {
          method: "GET",
          success: function (oData) {

            console.log("GetUserSite response:", oData);

            var sSite = (oData && (oData.UserSite ||
              (oData.GetUserSite && oData.GetUserSite.UserSite))) || "";

            sSite = String(sSite).trim();

            if (!sSite) {
              reject("No site is assigned to your user.");
              return;
            }

            resolve(sSite);

          },
          error: function (oError) {
            reject(oThis._extractODataErrorMessage(oError, "Could not determine your site."));
          }
        });

      });

    },

    _loadSupplySites: function () {

      var oView = this.getView();
      var oSiteModel = this.getOwnerComponent().getModel("siteModel");

      var oSitesJsonModel = new sap.ui.model.json.JSONModel({ results: [] });
      oView.setModel(oSitesJsonModel, "sites");

      if (!oSiteModel) {
        console.log("siteModel not available yet, skipping SupplySitesSet load.");
        return;
      }

      oSiteModel.read("/SupplySitesSet", {
        success: function (oData) {

          console.log("SupplySitesSet response:", oData);

          var aResults = (oData && oData.results) || [];
          oSitesJsonModel.setProperty("/results", aResults);

        },
        error: function (oError) {
          console.log("Could not load SupplySitesSet.", oError);
        }
      });

    },
    /**
 * GET /PoEditAllowed?PoNumber='...'
 * Resolves true only if the backend says Success = true.
 * Rejects (blocks edit) if the call itself fails.
 */
    _checkEditAllowed: function (sDocNo) {

      var oThis = this;
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      return new Promise(function (resolve, reject) {

        oPOModel.callFunction("/PoEditAllowed", {
          method: "GET",
          urlParameters: { PoNumber: sDocNo },
          success: function (oData) {

            console.log("PoEditAllowed response:", oData);

            // Can arrive as { Success: false } or { PoEditAllowed: { Success: false } }
            var oRes = (oData && oData.PoEditAllowed) || oData || {};
            var bAllowed = oRes.Success === true || oRes.Success === "true" || oRes.Success === "X";

            resolve({ allowed: bAllowed, message: oRes.Message || "" });

          },
          error: function (oError) {
            reject(oThis._extractODataErrorMessage(oError, "Could not check whether Purchase Order " + sDocNo + " can be edited."));
          }
        });

      });

    },
    onEditDocument: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var sDocNo = oVM.getProperty("/searchTerm");

      if (!sDocNo) {
        sap.m.MessageBox.warning("Please display a document before editing.");
        return;
      }

      var oPOModel = this.getOwnerComponent().getModel("poModel");

      // Step 1: mandatory validation - is this PO editable at all?
      this._checkEditAllowed(sDocNo).then(function (oResult) {

        if (!oResult.allowed) {
          sap.m.MessageBox.warning(
            oResult.message || "Purchase Order " + sDocNo + " cannot be edited."
          );
          return;
        }

        // Step 2: lock the PO, then switch to edit mode.
        oPOModel.callFunction("/PoLock", {
          method: "POST",
          urlParameters: {
            PoNumber: sDocNo,
            LockMode: "E"
          },
          success: function () {
            oThis._readAndDisplay(sDocNo, "EDIT");
            oVM.setProperty("/lockedPoNumber", sDocNo);
          },
          error: function (oError) {
            sap.m.MessageBox.error(
              oThis._extractODataErrorMessage(oError, "Could not lock Purchase Order " + sDocNo + " for editing.")
            );
          }
        });

      }, function (sMsg) {
        // The check itself failed: do not allow editing.
        sap.m.MessageBox.error(sMsg);
      });

    },




    // onEditDocument: function (oEvent) {

    //   var oThis = this;
    //   var oView = this.getView();
    //   var oVM = oView.getModel("viewModel");
    //   var sDocNo = oVM.getProperty("/searchTerm");

    //   if (!sDocNo) {
    //     sap.m.MessageBox.warning("Please display a document before editing.");
    //     return;
    //   }

    //   var oPOModel = this.getOwnerComponent().getModel("poModel");

    //   oPOModel.callFunction("/PoLock", {
    //     method: "POST",
    //     urlParameters: {
    //       PoNumber: sDocNo,
    //       LockMode: "E"
    //     },
    //     success: function (oData) {

    //       //oThis._readAndDisplay(sDocNo);
    //       //oVM.setProperty("/screenState", "EDIT");
    //       //oVM.setProperty("/lockedPoNumber", sDocNo);
    //       oThis._readAndDisplay(sDocNo, "EDIT");
    //       oVM.setProperty("/lockedPoNumber", sDocNo);

    //     },
    //     error: function (oError) {

    //       // TEMP DEBUG - remove after confirming the error shape.
    //       console.log("RAW PoLock ERROR OBJECT:", oError);
    //       console.log("responseText:", oError && oError.responseText);

    //       var sMsg = "Could not lock Purchase Order " + sDocNo + " for editing.";

    //       try {
    //         sMsg = JSON.parse(oError.responseText).error.message.value;
    //       } catch (e) {
    //         console.log("PARSE FAILED:", e);
    //       }

    //       sap.m.MessageBox.error(sMsg);

    //     }
    //   });

    // },

    onCreateDocument: function (oEvent) {

      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var oPODisplay = oView.getModel("poDisplay");

      // Reset the form for a fresh document.
      oPODisplay.setData({
        // In onInit and onCreateDocument, wherever poDisplay is initialized/reset:
        header: {
          purchaseOrder: "",
          docType: "",
          supplier: "",
          supplierDesc: "",
          destSite: "",
          destSiteDesc: "",
          compCode: "",
          purchOrg: "",
          purchGroup: "",
          createdBy: "",
          creationDate: null,
          hasReturnItems: false,
        },
        lineItems: [],
        history: [],
        attachments: []
      });
            // Create must offer only the allowed types. A type added earlier just
      // to display a PO (e.g. ZCS) must not stay in the list.
      var oDocTypesModel = oView.getModel("docTypes");
      oDocTypesModel.setProperty("/results", (this._aAllowedDocTypes || []).slice());

      oVM.setProperty("/pageTitle", "Create Purchase Order Request");
      oVM.setProperty("/screenState", "CREATE");
      oVM.setProperty("/searchTerm", "");

      var sSite = oVM.getProperty("/userSite");
      oPODisplay.setProperty("/header/destSite", sSite);
      oPODisplay.setProperty("/header/destSiteDesc", this._lookupSiteDesc(sSite));



    },

    onCancelDocument: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var sState = oVM.getProperty("/screenState");

      if (sState === "EDIT") {


        this._unlockIfNeeded(function () {
          var sDocNo = oVM.getProperty("/searchTerm");
          oThis._readAndDisplay(sDocNo);
        });

      } else if (sState === "CREATE") {


        oVM.setProperty("/screenState", "INITIAL");
        oVM.setProperty("/pageTitle", "Purchase Order Request");

      }

    },


    onSaveDocument: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var oPODisplay = oView.getModel("poDisplay");

      var oHeader = oPODisplay.getProperty("/header") || {};
      var aLineItems = oPODisplay.getProperty("/lineItems") || [];

      if (!aLineItems.length) {
        sap.m.MessageBox.warning("Please add at least one line item before saving.");
        return;
      }

      if (!oHeader.docType || !oHeader.supplier) {
        sap.m.MessageBox.warning("Please complete Document Type and Vendor before saving.");
        return;
      }
      if (!oHeader.destSite) {
        sap.m.MessageBox.warning("Your site has not been determined. Please try again.");
        return;
      }

      // Map internal field names to the backend's expected POItem structure.
      // Confirmed working shape from Postman: PoItem, Material, Plant,
      // Quantity, RetItem - no NetPrice, no CompCode/PurchOrg/PurGroup at
      // header level (the backend derives those automatically).
      var aToItems = aLineItems.map(function (oItem) {

        var fQty = parseFloat(oItem.qty) || 0;

        return {
          PoItem: String(oItem.itmNo),
          Material: oItem.artnumber,
          Plant: oItem.plant || oHeader.destSite || "",
          Quantity: fQty.toFixed(3),
          RetItem: !!oItem.returnFlag
        };
      });

      var oPayload = {
        DocType: oHeader.docType || "",
        Vendor: oHeader.supplier || "",
        ReasonCode: oHeader.trfReason || "",
        ToItems: aToItems
      };

      var oPOModel = this.getOwnerComponent().getModel("poModel");

      oPOModel.create("/POHeaderSet", oPayload, {
        success: function (oData) {

          var sNewPoNumber = oData && oData.PoNumber;

          sap.m.MessageToast.show(
            "Document " + (sNewPoNumber || "") + " was successfully created."
          );

          oVM.setProperty("/screenState", "DISPLAY");
          oVM.setProperty("/searchTerm", sNewPoNumber || "");

          if (sNewPoNumber) {
            oThis._readAndDisplay(sNewPoNumber, "DISPLAY");
          }

        },
        error: function (oError) {

          var sMsg = oThis._extractODataErrorMessage(oError, "Could not create the Purchase Order.");
          sap.m.MessageBox.error(sMsg);

        }
      });

    },
    onUpdateDocument: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var oPODisplay = oView.getModel("poDisplay");
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      var oHeader = oPODisplay.getProperty("/header") || {};
      var aLineItems = oPODisplay.getProperty("/lineItems") || [];
      var sDocNo = oHeader.purchaseOrder;

      if (!sDocNo) {
        sap.m.MessageBox.warning("No Purchase Order loaded to update.");
        return;
      }

      if (!this._dlgBusy) {
        this._dlgBusy = sap.ui.xmlfragment(
          "invictusbs.ui5.inventory.manage.purchaseorder.fragments.BusyDialog",
          this
        );
        this.getView().addDependent(this._dlgBusy);
      }
      this._dlgBusy.open();

      // Step 1: update the header.
      // this._updateHeader(sDocNo, oHeader)
      //   .then(function () {
      //     // Step 2: update each line item, one PATCH per item.
      //     return oThis._updateAllItems(sDocNo, aLineItems);
      //   })
      this._updateHeader(sDocNo, oHeader)
        .then(function () {
          // Step 2: delete the items the user removed.
          return oThis._deletePendingItems(sDocNo);
        })
        .then(function () {
          // Step 3: update/create the remaining items.
          return oThis._updateAllItems(sDocNo, aLineItems);
        })
        .then(function () {

          oThis._dlgBusy.close();
          sap.m.MessageToast.show("Document " + sDocNo + " was successfully updated.");

          oThis._unlockIfNeeded(function () {
            oThis._readAndDisplay(sDocNo, "DISPLAY");
          });

        })
        .catch(function (sErrMsg) {
          oThis._dlgBusy.close();
          sap.m.MessageBox.error(sErrMsg || "Could not update Purchase Order " + sDocNo + ".");
        });

    },

    /**
     * PATCH /POHeaderSet(PoNumber='...')
     */
    _updateHeader: function (sDocNo, oHeader) {
      var oThis = this;

      var oPOModel = this.getOwnerComponent().getModel("poModel");

      return new Promise(function (resolve, reject) {

        var oPayload = {
          Status: oHeader.status || "1",
          ReasonCode: oHeader.trfReason || ""
        };

        oPOModel.update("/POHeaderSet('" + sDocNo + "')", oPayload, {
          success: function () {
            resolve();
          },
          error: function (oError) {
            reject(oThis._extractODataErrorMessage(oError, "Could not update the Purchase Order header."));
          }
        });

      });

    },

    /**
     * PATCH /POItemSet(PoNumber='...',PoItem='...') for every line item.
     * Runs sequentially so one failure stops the chain and reports which
     * item failed.
     */
    _updateAllItems: function (sDocNo, aLineItems) {

      var oThis = this;

      return aLineItems.reduce(function (oPrevPromise, oItem) {

        return oPrevPromise.then(function () {

          if (oItem.isNew) {
            return oThis._createItem(sDocNo, oItem);
          }

          return oThis._updateItem(sDocNo, oItem);

        });

      }, Promise.resolve());

    },
    /**
 * DELETE /POItemSet(PoNumber='...',PoItem='...') -> 204 on success.
 */
    _deleteItem: function (sDocNo, vItmNo) {

      var oThis = this;
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      return new Promise(function (resolve, reject) {

        var sPoItem = String(vItmNo).padStart(5, "0");
        var sPath = "/POItemSet(PoNumber='" + sDocNo + "',PoItem='" + sPoItem + "')";

        oPOModel.remove(sPath, {
          success: function () {
            resolve();
          },
          error: function (oError) {
            reject(oThis._extractODataErrorMessage(oError, "Could not delete item " + sPoItem + "."));
          }
        });

      });

    },

    /**
     * Deletes all staged items one by one. Stops at the first error.
     */
    _deletePendingItems: function (sDocNo) {

      var oThis = this;
      var aPending = (this._aPendingDeletes || []).slice();

      return aPending.reduce(function (oPrev, vItmNo) {

        return oPrev.then(function () {
          return oThis._deleteItem(sDocNo, vItmNo).then(function () {
            // Drop it once deleted so a retry won't repeat it.
            oThis._aPendingDeletes = oThis._aPendingDeletes.filter(function (n) {
              return n !== vItmNo;
            });
          });
        });

      }, Promise.resolve());

    },

    /**
     * PATCH /POItemSet(PoNumber='...',PoItem='...')
     */
    _updateItem: function (sDocNo, oItem) {
      var oThis = this;

      var oPOModel = this.getOwnerComponent().getModel("poModel");

      return new Promise(function (resolve, reject) {

        // PoItem needs to be zero-padded to 5 digits ('00010'), matching
        // the sample URL - itmNo is stored as a plain number (10, 20...).
        var sPoItem = String(oItem.itmNo).padStart(5, "0");

        var fQty = parseFloat(oItem.qty) || 0;

        // Adjust field names against $metadata for POItem - only include
        // fields that are actually modifiable/changed.
        // var oPayload = {
        //   Quantity: fQty.toFixed(3)
        // };
        var oPayload = {
          Quantity: fQty.toFixed(3),
          RetItem: !!oItem.returnFlag
        };

        var sPath = "/POItemSet(PoNumber='" + sDocNo + "',PoItem='" + sPoItem + "')";

        oPOModel.update(sPath, oPayload, {
          success: function () {
            resolve();
          },
          error: function (oError) {
            reject(oThis._extractODataErrorMessage(oError, "Could not update item " + sPoItem + "."));
          }
        });

      });

    },
    /**
 * POST /POItemSet for a line item that was added while editing an
 * existing PO (i.e. it has no counterpart on the backend yet, so it
 * cannot be PATCHed - it must be created).
 */
    _createItem: function (sDocNo, oItem) {

      var oThis = this;
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      return new Promise(function (resolve, reject) {

        var fQty = parseFloat(oItem.qty) || 0;

        var oPayload = {
          PoNumber: sDocNo,
          PoItem: String(oItem.itmNo),
          Material: oItem.artnumber,
          Plant: oItem.plant || "",
          Quantity: fQty.toFixed(3),
          RetItem: !!oItem.returnFlag
        };

        oPOModel.create("/POItemSet", oPayload, {
          success: function () {
            oItem.isNew = false;
            resolve();
          },
          error: function (oError) {
            reject(oThis._extractODataErrorMessage(oError, "Could not add item " + oItem.itmNo + "."));
          }
        });

      });

    },
    onBeforeShow: function (oEvent) {


      // var oThis = this;
      // var oView = this.getView();
      // var oCore = sap.ui.getCore();

      // oView.byId("pgHome").setShowFooter(true);
      // oView.byId("idBtnCreate").setVisible(false);







    },
    onMorePress: function (oEvent) {

      if (!this._oActionSheet) {

        this._oActionSheet = new sap.m.ActionSheet({

          buttons: [

            new sap.m.Button({
              text: "Attachment List",
              icon: "sap-icon://attachment",
              press: this.onAttachmentList.bind(this)
            }),

            new sap.m.Button({
              text: "Create Attachment",
              icon: "sap-icon://add",
              press: this.onCreateAttachment.bind(this)
            }),

            new sap.m.Button({
              text: "Workflow",
              icon: "sap-icon://workflow-tasks",
              press: this.onWorkflow.bind(this)
            })
          ]
        });

        this.getView().addDependent(this._oActionSheet);
      }

      this._oActionSheet.openBy(oEvent.getSource());
    },
    onAttachmentList: function () {

      var oView = this.getView();
      var aAttachments = oView.getModel("poDisplay").getProperty("/attachments") || [];

      if (!aAttachments.length) {
        sap.m.MessageToast.show("No attachments found for this Purchase Order. Display a document first.");
        return;
      }

      if (!this._oAttachmentListDialog) {
        this._oAttachmentListDialog = sap.ui.xmlfragment(
          oView.getId(),
          "invictusbs.ui5.inventory.manage.purchaseorder.fragments.attachmentList",
          this
        );
        oView.addDependent(this._oAttachmentListDialog);
      }

      this._oAttachmentListDialog.open();

    },

    onAttachmentItemPress: function (oEvent) {

      var oItem = oEvent.getSource().getBindingContext("poDisplay").getObject();
      //this.onGetAttachmentContent(oItem.attaId);
      this.onGetAttachmentContent(oItem.attaId, oItem.fileName);

    },

    onCloseAttachmentList: function () {

      if (this._oAttachmentListDialog) {
        this._oAttachmentListDialog.close();
      }

    },

    onCreateAttachment: function () {

      var oView = this.getView();

      if (!this._oCreateAttachmentDialog) {

        this._oCreateAttachmentDialog = sap.ui.xmlfragment(
          oView.getId(),
          "invictusbs.ui5.inventory.manage.purchaseorder.fragments.createAttachment",
          this
        );


        oView.addDependent(this._oCreateAttachmentDialog);
      }

      this._oCreateAttachmentDialog.open();
    },
    // onFileUploaderChange: function (oEvent) {

    //   var aFiles = oEvent.getParameter("files");
    //   this._oSelectedAttachmentFile = (aFiles && aFiles[0]) || null;

    // },
    onFileUploaderChange: function (oEvent) {

      var aFiles = oEvent.getParameter("files");
      var oFile = (aFiles && aFiles[0]) || null;

      // Second line of defence - fileType on the FileUploader restricts
      // the picker, but verify here too in case the control is bypassed.
      if (oFile) {

        // code commented by ganesh on 26th oct for accepting all file types
        // var sExt = (oFile.name || "").split(".").pop().toLowerCase();

        // if (sExt !== "pdf") {
        //   sap.m.MessageBox.error("Only PDF files can be uploaded.");
        //   this._oSelectedAttachmentFile = null;
        //   oEvent.getSource().clear();
        //   return;
        // }
        // code commented by ganesh on 26th oct for accepting all file types

      }

      this._oSelectedAttachmentFile = oFile;

    },

    // onFileTypeMismatch: function (oEvent) {

    //   sap.m.MessageBox.error("Only PDF files can be uploaded.");
    //   this._oSelectedAttachmentFile = null;
    //   oEvent.getSource().clear();

    // },
    onCloseAttachmentDialog: function () {

      if (this._oCreateAttachmentDialog) {
        this._oCreateAttachmentDialog.close();
      }

    },
    onUploadAttachment: function () {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var sDocNo = oVM.getProperty("/searchTerm");

      if (!sDocNo) {
        sap.m.MessageBox.warning("Please display or create a document before attaching a file.");
        return;
      }

      var oFile = this._oSelectedAttachmentFile;

      if (!oFile) {
        sap.m.MessageBox.warning("Please choose a file first.");
        return;
      }
      if (this._bUploadInProgress) {
        return;
      }
      this._bUploadInProgress = true;

      var oReader = new FileReader();

      oReader.onload = function (oEvt) {

        //var sHex = oThis._arrayBufferToHex(oEvt.target.result);

        var sHex = oThis._arrayBufferToBase64(oEvt.target.result);

        var oPayload = {
          ContentsHex: sHex,
          FileName: oFile.name
        };

        var oPOModel = oThis.getOwnerComponent().getModel("poModel");

        oPOModel.create("/POHeaderSet('" + sDocNo + "')/ToAttachment", oPayload, {
          success: function () {

            oThis._bUploadInProgress = false;

            sap.m.MessageToast.show("Attachment uploaded successfully.");

            if (oThis._oCreateAttachmentDialog) {
              oThis._oCreateAttachmentDialog.close();
            }

            // Refresh so the new file shows up in the attachment list.
            oThis._readAndDisplay(sDocNo, oVM.getProperty("/screenState"));

          },
          error: function (oError) {

            oThis._bUploadInProgress = false;

            var sMsg = "Could not upload attachment.";

            try {
              sMsg = JSON.parse(oError.responseText).error.message.value;
            } catch (e) {
              // keep fallback
            }

            sap.m.MessageBox.error(sMsg);

          }
        });
      };

      oReader.onerror = function () {
        sap.m.MessageBox.error("Could not read the selected file.");
      };

      oReader.readAsArrayBuffer(oFile);

    },
    _arrayBufferToBase64: function (buffer) {
      var binary = "";
      var bytes = new Uint8Array(buffer);
      var len = bytes.byteLength;

      for (var i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
      }

      return btoa(binary);
    },

    onWorkflow: function () {
      sap.m.MessageToast.show("Workflow");
    },
    onDocSearchLiveChange: function (oEvent) {

      var oField = oEvent.getSource();
      var sValue = oEvent.getParameter("newValue") || "";

      // Strip anything that is not a digit and cap at 10 characters.
      var sClean = sValue.replace(/\D/g, "").substring(0, 10);

      if (sClean !== sValue) {
        oField.setValue(sClean);
        this.getView().getModel("viewModel").setProperty("/searchTerm", sClean);
      }

    },

    onDisplayDocument: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var sDocNo = oVM.getProperty("/searchTerm");

      if (!sDocNo) {
        sap.m.MessageBox.warning("Please enter a document number.");
        return;
      }

      if (!/^\d{1,10}$/.test(sDocNo)) {
        sap.m.MessageBox.warning("Document number must contain digits only, maximum 10 digits.");
        return;
      }

      this._unlockIfNeeded(function () {

        oThis._readAndDisplay(sDocNo);

      });

    },

    /*_unlockIfNeeded: function (fnAfter) {

      var oVM = this.getView().getModel("viewModel");
      var sLockedPo = oVM.getProperty("/lockedPoNumber");

      // Nothing locked (e.g. plain Display flow) - proceed immediately,
      // exactly as before.
      if (!sLockedPo) {
        fnAfter();
        return;
      }

      var oPOModel = this.getOwnerComponent().getModel("poModel");

      oPOModel.callFunction("/PoUnlock", {
        method: "POST",
        urlParameters: {
          PoNumber: sLockedPo
        },
        success: function () {
          oVM.setProperty("/lockedPoNumber", "");
          oVM.setProperty("/editMode", false);
          fnAfter();
        },
        error: function (oError) {
          // Don't block navigation if unlock fails server-side; log it.
          console.log("Could not unlock PO " + sLockedPo, oError);
          oVM.setProperty("/lockedPoNumber", "");
          oVM.setProperty("/editMode", false);
          fnAfter();
        }
      });

    }, */

    _unlockIfNeeded: function (fnAfter) {

      var oVM = this.getView().getModel("viewModel");
      var sLockedPo = oVM.getProperty("/lockedPoNumber");

      if (!sLockedPo) {
        fnAfter();
        return;
      }

      var oPOModel = this.getOwnerComponent().getModel("poModel");

      oPOModel.callFunction("/PoUnlock", {
        method: "POST",
        urlParameters: {
          PoNumber: sLockedPo
        },
        success: function () {
          oVM.setProperty("/lockedPoNumber", "");
          fnAfter();
        },
        error: function (oError) {
          console.log("Could not unlock PO " + sLockedPo, oError);
          oVM.setProperty("/lockedPoNumber", "");
          fnAfter();
        }
      });

    },
    _readAndDisplay: function (sDocNo, sTargetState) {

      var oThis = this;
      var oView = this.getView();
      var oVM = oView.getModel("viewModel");
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      sTargetState = sTargetState || "DISPLAY";

      if (!oPOModel) {
        sap.m.MessageBox.error("The 'poModel' is not configured. Check manifest.json (sap.app/dataSources.poService + sap.ui5/models.poModel).");
        return;
      }

      oPOModel.read("/POHeaderSet('" + sDocNo + "')", {
        urlParameters: {
          "$expand": "ToItems,ToAttachments,ToHistoryItems"
        },
        success: function (oData) {

          console.log("Z_MANAGE_PO_SRV POHeaderSet response:", oData);

          oThis._mapPOData(oData);

          //oVM.setProperty("/pageTitle", "Display Purchase Order Request " + sDocNo);
          //oVM.setProperty("/displayMode", true);
          //oVM.setProperty("/screenState", "DISPLAY");
          var sTitlePrefix = (sTargetState === "EDIT") ? "Edit Purchase Order Request " : "Display Purchase Order Request ";
          oVM.setProperty("/pageTitle", sTitlePrefix + sDocNo);
          oVM.setProperty("/screenState", sTargetState);

        },
        error: function (oError) {

          var sMsg = "Could not load Purchase Order " + sDocNo + ".";

          try {
            sMsg = JSON.parse(oError.responseText).error.message.value;
          } catch (e) {
            // keep fallback message
          }

          sap.m.MessageBox.error(sMsg);

        }
      });

    },
    _lookupSiteDesc: function (sSiteCode) {

      if (!sSiteCode) { return ""; }

      var aSites = (this.getView().getModel("sites") && this.getView().getModel("sites").getProperty("/results")) || [];

      for (var i = 0; i < aSites.length; i++) {
        if (aSites[i].site === sSiteCode) {
          return aSites[i].siteDesciption || "";
        }
      }

      return "";

    },
    /**
 * Extracts a human-readable message from an OData error response.
 * SAP Gateway wraps BAPI return-table failures inside
 * error.innererror.errordetails[] - the top-level error.message.value
 * is often a generic wrapper ("An exception was raised") while the
 * real, specific messages live in errordetails. This concatenates
 * all of them (excluding pure informational/success rows) so the
 * user sees the actual BAPI messages.
 */
    _extractODataErrorMessage: function (oError, sFallback) {

      try {

        var oBody = JSON.parse(oError.responseText);
        var oErr = oBody && oBody.error;

        if (!oErr) {
          return sFallback;
        }

        var aDetails = (oErr.innererror &&
          oErr.innererror.errordetails) || [];

        // Keep error/warning rows; skip pure "success"/info noise if any.
        var aMessages = aDetails
          .filter(function (oDetail) {
            return oDetail.message &&
              (oDetail.severity === "error" || oDetail.severity === "warning");
          })
          .map(function (oDetail) {
            return oDetail.message;
          });

        if (aMessages.length) {
          // De-duplicate identical messages (BAPI sometimes repeats them).
          aMessages = aMessages.filter(function (sMsg, iIdx) {
            return aMessages.indexOf(sMsg) === iIdx;
          });
          return aMessages.join("\n");
        }

        // No usable errordetails - fall back to the top-level message.
        if (oErr.message && oErr.message.value) {
          return oErr.message.value;
        }

        return sFallback;

      } catch (e) {
        return sFallback;
      }

    },
    /**
 * GET /VHDocumentTypeSet('<key>') - used when the PO's type is not in
 * the list loaded for the dropdown (e.g. ZCS). Adds it to the dropdown
 * so the description is shown.
 */
    _ensureDocTypeText: function (sDocType) {

      var oThis = this;
      var oPOModel = this.getOwnerComponent().getModel("poModel");
      var oDocTypesModel = this.getView().getModel("docTypes");

      if (!sDocType || !oPOModel || !oDocTypesModel) { return; }

      var aCurrent = oDocTypesModel.getProperty("/results") || [];
      var bThere = aCurrent.some(function (o) { return (o.Key || "").trim() === sDocType; });

      // Already in the list with a real description - nothing to do.
      if (bThere && aCurrent.filter(function (o) {
        return (o.Key || "").trim() === sDocType && (o.Value || "").trim() !== sDocType;
      }).length) {
        return;
      }

      oPOModel.read("/VHDocumentTypeSet('" + sDocType + "')", {
        success: function (oData) {

          var aList = (oDocTypesModel.getProperty("/results") || []).filter(function (o) {
            return (o.Key || "").trim() !== sDocType;
          });

          aList.push({ Key: sDocType, Value: (oData && oData.Value) || sDocType });
          oDocTypesModel.setProperty("/results", aList);

          // Re-apply the key so the Select shows the new item.
          var oPODisplay = oThis.getView().getModel("poDisplay");
          oPODisplay.setProperty("/header/docType", "");
          oPODisplay.setProperty("/header/docType", sDocType);

        },
        error: function (oError) {
          console.log("Could not read VHDocumentTypeSet('" + sDocType + "').", oError);
        }
      });

    },
    _mapPOData: function (oData) {
      var oThis = this;
      this._aPendingDeletes = [];

      var oPODisplay = this.getView().getModel("poDisplay");

      function pick(oRow, aKeys) {
        for (var i = 0; i < aKeys.length; i++) {
          if (oRow[aKeys[i]] !== undefined) {
            return oRow[aKeys[i]];
          }
        }
        return undefined;
      }

      var sDocType = (pick(oData, ["DocType", "Bsart", "PoType"]) || "").trim();
      var sVendor = (pick(oData, ["Supplier", "Lifnr", "Vendor"]) || "").trim();


      oPODisplay.setProperty("/header/purchaseOrder", pick(oData, ["PoNumber"]));
      //oPODisplay.setProperty("/header/docType", pick(oData, ["DocType", "Bsart", "PoType"]));
      //oPODisplay.setProperty("/header/supplier", pick(oData, ["Supplier", "Lifnr", "Vendor"]));
      oPODisplay.setProperty("/header/docType", sDocType);
      // If this PO's type isn't one of the allowed types, add it to the
      // dropdown so it is displayed correctly instead of falling back to NB.
      var oDocTypesModel = this.getView().getModel("docTypes");
      var aBase = this._aAllowedDocTypes || [];
      var bKnown = aBase.some(function (o) { return (o.Key || "").trim() === sDocType; });

      if (!bKnown && sDocType) {
        var oExtra = (this._aAllDocTypes || []).filter(function (o) {
          return (o.Key || "").trim() === sDocType;
        })[0] || { Key: sDocType, Value: sDocType };
        oDocTypesModel.setProperty("/results", aBase.concat([oExtra]));
      } else {
        oDocTypesModel.setProperty("/results", aBase);
      }
      this._ensureDocTypeText(sDocType);
      oPODisplay.setProperty("/header/supplier", sVendor);
      // TEMP: raw vendor code shown until backend confirms vendor<->site mapping.
      oPODisplay.setProperty("/header/supplierDesc", "Vendor " + sVendor);
      oPODisplay.setProperty("/header/supplierDesc", pick(oData, ["SupplierDesc", "VendorDesc", "LifnrDesc"]));
      oPODisplay.setProperty("/header/destSiteDesc", pick(oData, ["DestSiteDesc", "ReslDesc", "SiteDesc"]));
      oPODisplay.setProperty("/header/createdBy", pick(oData, ["CreatedBy", "Ernam"]));
      //oPODisplay.setProperty("/header/creationDate", pick(oData, ["CreatDate", "CreationDate", "Aedat", "Erdat"]));
      oPODisplay.setProperty("/header/creationDate", oThis._toJsDate(pick(oData, ["CreatDate", "CreationDate", "Aedat", "Erdat"])));
      oPODisplay.setProperty("/header/status", pick(oData, ["Status"]));
      oPODisplay.setProperty("/header/trfReason", (pick(oData, ["ReasonCode"]) || "").trim());
      var aItems = (oData.ToItems && oData.ToItems.results) || [];

      // DeleteInd is a soft-delete flag from SAP - items marked deleted in
      // the system still come back in ToItems, but should not appear as
      // active line items in this table.
      var aActiveItems = aItems.filter(function (oItem) {
        return !oItem.DeleteInd || oItem.DeleteInd.trim() === "";
      });

      var aLineItems = aActiveItems.map(function (oItem) {
        return {
          itmNo: oItem.PoItem,
          accAssCat: oItem.Acctasscat,
          itemCat: oItem.ItemCat,
          artnumber: oItem.Material,
          description: oItem.ShortText,
          qty: oItem.Quantity,
          uom: oItem.PoUnit,
          returnFlag: oItem.RetItem,
          netValue: oItem.NetPrice,

          //delDate: oItem.GrToDate,
          delDate: oThis._toJsDate(oItem.DeliveryDate),
          storageLoc: oItem.StgeLoc
        };
      });
      oPODisplay.setProperty("/lineItems", aLineItems);
      oThis._recomputeReturnVisibility();
      if (aActiveItems.length) {
        oPODisplay.setProperty("/header/destSite", aActiveItems[0].Plant || "");
        oPODisplay.setProperty("/header/destSiteDesc", oThis._lookupSiteDesc(aActiveItems[0].Plant));
      }

      if (aItems.length) {
        oPODisplay.setProperty("/header/destSite", aItems[0].Plant || "");
      }


      var aHistory = (oData.ToHistoryItems && oData.ToHistoryItems.results) || [];

      var aHistoryItems = aHistory.map(function (oHist) {
        return {
          // postingDate: oHist.PstngDate,
          // entryDate: oHist.EntryDate,
          postingDate: this._toJsDate(oHist.PstngDate),
          entryDate: this._toJsDate(oHist.EntryDate),
          entryTime: this._formatEdmTime(oHist.EntryTime),
          movType: oHist.MoveType,
          matDocNo: oHist.MatDoc,
          qty: oHist.Quantity,
          amount: oHist.ValLoccur
        };
      }, this);
      oPODisplay.setProperty("/history", aHistoryItems);

      // Attachment list - confirmed from POAttachmentList EntityType.
      // Note: Filename is lowercase 'n' here (different from POAttachment).
      var aAttach = (oData.ToAttachments && oData.ToAttachments.results) || [];

      // var aAttachments = aAttach.map(function (oAtt) {
      //   return {
      //     attaId: oAtt.AttaId,
      //     fileName: oAtt.Filename,
      //     fileSize: oAtt.Filesize,
      //     description: oAtt.Descr,
      //     createdBy: oAtt.CrName,
      //     createdOn: oAtt.CrDate
      //   };
      // });
      var aAttachments = aAttach.map(function (oAtt) {
        return {
          attaId: oAtt.AttaId,
          fileName: oAtt.Filename || oAtt.Descr || "Unnamed attachment",
          fileSize: oAtt.Filesize,
          description: oAtt.Descr,
          createdBy: oAtt.CrName,
          createdOn: oAtt.CrDate
        };
      });
      oPODisplay.setProperty("/attachments", aAttachments);
      console.log("HEADER DATA:", oPODisplay.getProperty("/header"));

      oPODisplay.refresh();
    },
    /**
 * Converts an OData V2 "/Date(1374624000000)/" string into a JS Date.
 * Passes through real Date objects, returns null for empty values.
 */
    _toJsDate: function (vDate) {
      if (!vDate) { return null; }
      if (vDate instanceof Date) { return vDate; }
      var m = /\/Date\((-?\d+)\)\//.exec(vDate);
      return m ? new Date(parseInt(m[1], 10)) : null;
    },
    _formatEdmTime: function (vTime) {

      if (!vTime) {
        return "";
      }

      function pad(n) { return n < 10 ? "0" + n : String(n); }

      // v2 ODataModel: { ms: 34517000, __edmType: "Edm.Time" }
      if (typeof vTime === "object" && vTime.ms !== undefined) {
        var iTotal = Math.floor(vTime.ms / 1000);
        return pad(Math.floor(iTotal / 3600)) + ":" +
          pad(Math.floor((iTotal % 3600) / 60)) + ":" +
          pad(iTotal % 60);
      }

      // Raw string form: "PT09H35M17S"
      var m = /^PT(\d+)H(\d+)M(\d+)S$/.exec(vTime);
      if (!m) {
        return String(vTime);
      }
      return pad(parseInt(m[1], 10)) + ":" + pad(parseInt(m[2], 10)) + ":" + pad(parseInt(m[3], 10));
    },
    /**
 * GET /POPrintPreviewSet(PoNumber='...') -> PDF as hex in ContentsHex.
 */
    onPrintPreview: function () {

      var oThis = this;
      var sDocNo = this.getView().getModel("poDisplay").getProperty("/header/purchaseOrder");
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      if (!sDocNo) {
        sap.m.MessageBox.warning("Please display a document first.");
        return;
      }

      oPOModel.read("/POPrintPreviewSet(PoNumber='" + sDocNo + "')", {
        success: function (oData) {

          console.log("POPrintPreviewSet response:", oData);

          var sContent = (oData && oData.ContentsHex) || "";

          if (!sContent) {
            sap.m.MessageBox.error("No print preview content was returned for PO " + sDocNo + ".");
            return;
          }

          try {

            var aBytes = /^[0-9a-fA-F]+$/.test(sContent)
              ? oThis._hexToUint8Array(sContent)
              : oThis._base64ToUint8Array(sContent);

            var sMime = (oData.MimeType || "application/pdf").trim();
            var sUrl = URL.createObjectURL(new Blob([aBytes], { type: sMime }));

            oThis._openPdfViewer(sUrl, "Purchase Order " + sDocNo);

          } catch (e) {
            sap.m.MessageBox.error("Could not open the print preview: " + e.message);
          }

        },
        error: function (oError) {
          sap.m.MessageBox.error(
            oThis._extractODataErrorMessage(oError, "Could not load the print preview for PO " + sDocNo + ".")
          );
        }
      });

    },
    onGetAttachmentContent: function (sAttaId, sKnownFileName) {

      var oThis = this;
      var oPOModel = this.getOwnerComponent().getModel("poModel");

      oPOModel.read("/POAttachmentSet(AttaId='" + sAttaId + "')", {
        success: function (oData) {

          console.log("ATTACHMENT CONTENT RESPONSE:", oData);

          try {

            // Prefer the filename already known from the attachment list
            // (POAttachmentListSet -> Filename/Descr), since POAttachmentSet
            // itself returns an empty FileName from this backend.
            var sFileName = sKnownFileName || oData.Filename || oData.FileName || oData.fileName || "attachment";

            var sContent = oData.ContentsHex || oData.Contents || oData.ContentBinary || oData.Content || "";
            window._dbgContent = sContent;
            if (!sContent) {
              sap.m.MessageBox.error("No content returned for this attachment.");
              return;
            }

            var aBytes;

            var bLooksLikeHex = /^[0-9a-fA-F]+$/.test(sContent);

            if (bLooksLikeHex) {
              aBytes = oThis._hexToUint8Array(sContent);
            } else {
              aBytes = oThis._base64ToUint8Array(sContent);
            }

            var sMime = oThis._guessMimeType(sFileName);
            var oBlob = new Blob([aBytes], { type: sMime });
            var sUrl = URL.createObjectURL(oBlob);

            if (sMime === "application/pdf") {

              oThis._openPdfViewer(sUrl, sFileName);

            } else {

              var oLink = document.createElement("a");
              oLink.href = sUrl;
              oLink.download = sFileName;
              document.body.appendChild(oLink);
              oLink.click();
              document.body.removeChild(oLink);

              setTimeout(function () {
                URL.revokeObjectURL(sUrl);
              }, 60000);

            }

          } catch (e) {
            sap.m.MessageBox.error("Could not open attachment content: " + e.message);
          }

        },
        error: function (oError) {
          sap.m.MessageBox.error("Could not retrieve attachment content for " + sAttaId + ".");
        }
      });

    },

    _openPdfViewer: function (sBlobUrl, sFileName) {

      var oThis = this;

      if (!this._oPdfViewerDialog) {

        this._oPdfViewerDialog = new sap.m.Dialog({
          title: "Document",
          contentWidth: "90%",
          contentHeight: "90%",
          resizable: true,
          draggable: true,
          verticalScrolling: false,
          horizontalScrolling: false,
          beginButton: new sap.m.Button({
            text: "Print",
            icon: "sap-icon://print",
            press: function () {

              var oIframe = document.getElementById("idPdfViewerFrame");

              try {
                oIframe.contentWindow.focus();
                oIframe.contentWindow.print();
              } catch (e) {
                sap.m.MessageBox.warning("Could not trigger print for this document.");
              }

            }
          }),
          endButton: new sap.m.Button({
            text: "Close",
            press: function () {
              oThis._oPdfViewerDialog.close();
            }
          }),
          afterClose: function () {
            var sUrl = oThis._oPdfViewerDialog.data("currentUrl");
            if (sUrl) {
              URL.revokeObjectURL(sUrl);
            }
          }
        });

        this._oPdfViewerDialog.addStyleClass("sapUiNoContentPadding");
        this.getView().addDependent(this._oPdfViewerDialog);

      }

      this._oPdfViewerDialog.destroyContent();

      // The wrapper div needs an explicit height chain, otherwise the
      // iframe's height:100% collapses and the PDF renders in a short
      // strip with blank space below it.
      this._oPdfViewerDialog.addContent(new sap.ui.core.HTML({
        content:
          "<div style='width:100%; height:100%; display:flex;'>" +
          "<iframe id='idPdfViewerFrame' src='" + sBlobUrl + "' " +
          "style='width:100%; height:100%; flex:1 1 auto; border:none;'></iframe>" +
          "</div>"
      }));

      this._oPdfViewerDialog.setTitle(sFileName || "Document");
      this._oPdfViewerDialog.data("currentUrl", sBlobUrl);
      this._oPdfViewerDialog.data("currentFileName", sFileName || "document.pdf");

      this._oPdfViewerDialog.open();

    },

    /**
     * Converts a Base64 string into a Uint8Array of raw bytes.
     */
    _base64ToUint8Array: function (sBase64) {

      var sBinary = atob(sBase64);
      var aBytes = new Uint8Array(sBinary.length);

      for (var i = 0; i < sBinary.length; i++) {
        aBytes[i] = sBinary.charCodeAt(i);
      }

      return aBytes;
    },

    /**
     * Converts an ArrayBuffer of raw file bytes into a hex string,
     * matching the ContentsHex format expected by ToAttachment.
     */
    _arrayBufferToHex: function (oBuffer) {

      var aBytes = new Uint8Array(oBuffer);
      var sHex = "";

      for (var i = 0; i < aBytes.length; i++) {
        var sByte = aBytes[i].toString(16);
        sHex += (sByte.length < 2 ? "0" + sByte : sByte);
      }

      return sHex;

    },
    _hexToUint8Array: function (sHex) {

      if (!sHex) {
        return new Uint8Array(0);
      }

      var aBytes = new Uint8Array(sHex.length / 2);

      for (var i = 0; i < sHex.length; i += 2) {
        aBytes[i / 2] = parseInt(sHex.substr(i, 2), 16);
      }

      return aBytes;
    },

    /**
     * Best-effort MIME type lookup from a file extension, since
     * POAttachment does not expose a MimeType field. Extend this map as
     * new attachment types show up in practice.
     */
    _guessMimeType: function (sFileName) {

      var sExt = (sFileName || "").split(".").pop().toLowerCase();

      var mMap = {
        pdf: "application/pdf",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
        gif: "image/gif",
        txt: "text/plain",
        csv: "text/csv",
        xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        xls: "application/vnd.ms-excel",
        doc: "application/msword",
        docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      };

      return mMap[sExt] || "application/octet-stream";
    },

    onSrcSite: function (oEvent) {


      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();


      var srcSite = oEvent.getParameter("newValue");
      var sLen;


      if (srcSite) {

        srcSite = srcSite.toUpperCase();
        //
        if (srcSite.length == 4) {

          var oStore = oCore.getModel("oStore");
          var arrStore = oStore.getProperty("/d/results")
          var srcDesc = "";

          for (var i = 0; i < arrStore.length; i++) {

            if (srcSite == arrStore[i].supplySite) {

              srcDesc = arrStore[i].supplySiteDesc

              //                  oView.byId("idTxtSrcSite").setText(srcDesc)

              oCore.getModel("oTransferHdr").setProperty("/srcSiteDesc", srcDesc)
              oView.getModel("oTransferHdr").setProperty("/srcSiteDesc", srcDesc)

              oView.byId("idInpSrcSite").setEditable(false)



              break;
            };

          };



        };

      };

      oCore.getModel("oTransferHdr").setProperty("/srcSite", srcSite)
      oView.getModel("oTransferHdr").setProperty("/srcSite", srcSite)

      oThis._chkHdr();



    },

    onDestSite: function (oEvent) {


      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      var destSite = oEvent.getParameter("newValue");
      var sLen;

      if (destSite) {

        destSite = destSite.toUpperCase();

        if (destSite.length == 4) {

          var oStore = oCore.getModel("oStore");
          var arrStore = oStore.getProperty("/d/results")
          var destDesc = "";

          for (var i = 0; i < arrStore.length; i++) {

            if (destSite == arrStore[i].site) {

              destDesc = arrStore[i].siteDesciption

              //                   oView.byId("idTxtDestSite").setText(destDesc)

              oCore.getModel("oTransferHdr").setProperty("/destSiteDesc", destDesc)
              oView.getModel("oTransferHdr").setProperty("/destSiteDesc", destDesc)

              oView.byId("idInpDestSite").setEditable(false)

              break;
            }

          }



        };
      };

      oCore.getModel("oTransferHdr").setProperty("/destSite", destSite)
      oView.getModel("oTransferHdr").setProperty("/destSite", destSite)

      oThis._chkHdr();

    },

    onSlctTrfReason: function (oEvent) {


      // var oThis = this;
      // var oView = this.getView();
      // var oCore = sap.ui.getCore();

      // oThis._chkHdr();

    },
    onAddArticle: function (oEvent) {

      var oThis = this;

      // If opened from a row's value-help icon, remember that row so
      // handleCloseArtSel fills it instead of appending a new line.
      var oSource = oEvent && oEvent.getSource && oEvent.getSource();
      var oCtx = oSource && oSource.getBindingContext && oSource.getBindingContext("poDisplay");
      this._sArticleTargetPath = oCtx ? oCtx.getPath() : null;

      if (!oThis.dlgArtSelect) {
        oThis.dlgArtSelect = sap.ui.xmlfragment("invictusbs.ui5.inventory.manage.purchaseorder.fragments.addArticle", oThis);
      }

      oThis.dlgArtSelect.setMultiSelect(false);
      jQuery.sap.syncStyleClass("sapUiSizeCompact", oThis.getView(), oThis.dlgArtSelect);
      oThis.dlgArtSelect.open();

    },

    // onAddArticle: function (oEvent) {


    //   var oThis = this;
    //   var oView = this.getView();
    //   var oCore = sap.ui.getCore();


    //   if (!oThis.dlgArtSelect) {
    //     oThis.dlgArtSelect = sap.ui.xmlfragment("invictusbs.ui5.inventory.manage.purchaseorder.fragments.addArticle", oThis);
    //   };

    //   oThis.dlgArtSelect.setMultiSelect(false);
    //   //      oThis.dlgArtSelect.setModel(oThis.getView().getModel("artList"));
    //   jQuery.sap.syncStyleClass("sapUiSizeCompact", oThis.getView(), oThis.dlgArtSelect);
    //   oThis.dlgArtSelect.open();

    // },
    handleSearchArtSel: function (oEvent) {

      var oThis = this;
      var searcTerm = oEvent.getParameter("value");

      if (searcTerm) {

        var iTokenAtCallTime = this._iArticleSearchToken;

        oThis._loadArticleList(searcTerm).then(function () {
        }, function (sReason) {

          // Only surface the error if no newer search has superseded this one.
          if (iTokenAtCallTime === oThis._iArticleSearchToken) {
            sap.m.MessageBox.alert(sReason || "No Articles Found", {
              title: "Article List"
            });
          }

        });

      }

    },


    // handleSearchArtSel: function (oEvent) {

    //   var oThis = this;
    //   var searcTerm = oEvent.getParameter("value");

    //   if (searcTerm) {
    //     oThis._loadArticleList(searcTerm).then(function () {
    //     }, function (sReason) {
    //       sap.m.MessageBox.alert(sReason || "No Articles Found", {
    //         title: "Article List"
    //       });
    //     });
    //   }

    // },
    handleCloseArtSel: function (oEvent) {

      var oView = this.getView();
      var oPODisplay = oView.getModel("poDisplay");

      var aContexts = oEvent.getParameter("selectedContexts");

      if (!aContexts || !aContexts.length) {
        this._sArticleTargetPath = null;
        return;
      }

      var oArt = aContexts[0].getObject();

      // Opened from an existing row's F4 - populate that row in place.
      if (this._sArticleTargetPath) {

        var sPath = this._sArticleTargetPath;

        oPODisplay.setProperty(sPath + "/artnumber", String(oArt.articleNumber).trim());
        oPODisplay.setProperty(sPath + "/description", oArt.description || "");
        oPODisplay.setProperty(sPath + "/netValue", (oArt.priceVat || "").trim());
        oPODisplay.setProperty(sPath + "/uom", "EA");

        oPODisplay.refresh();
        this._sArticleTargetPath = null;
        return;

      }

      // Otherwise append a new line, as before.
      var aLineItems = oPODisplay.getProperty("/lineItems") || [];

      var oNewLine = {
        itmNo: "",
        accAssCat: "",
        itemCat: "",
        artnumber: oArt.articleNumber,
        description: oArt.description,
        qty: "",
        uom: "EA",
        returnFlag: false,
        netValue: (oArt.priceVat || "").trim(),
        delDate: "",
        storageLoc: "",
        isNew: true
      };
      // New number = highest existing (or pending-delete) number + 10,
      // so SAP item numbers are never changed.
      var iMax = 0;
      aLineItems.forEach(function (o) {
        var n = parseInt(o.itmNo, 10);
        if (n > iMax) { iMax = n; }
      });
      (this._aPendingDeletes || []).forEach(function (v) {
        var n = parseInt(v, 10);
        if (n > iMax) { iMax = n; }
      });
      oNewLine.itmNo = iMax + 10;

      aLineItems.push(oNewLine);

      oPODisplay.setProperty("/lineItems", aLineItems);
      oPODisplay.refresh();

      this._recomputeReturnVisibility();

      // aLineItems.push(oNewLine);

      // var itemLine = 0;
      // for (var i = 0; i < aLineItems.length; i++) {
      //   itemLine = itemLine + 10;
      //   aLineItems[i].itmNo = itemLine;
      // }

      // oPODisplay.setProperty("/lineItems", aLineItems);
      // oPODisplay.refresh();

      // this._recomputeReturnVisibility();

    },
    // handleCloseArtSel: function (oEvent) {

    //   var oView = this.getView();
    //   var oPODisplay = oView.getModel("poDisplay");

    //   var aContexts = oEvent.getParameter("selectedContexts");

    //   if (!aContexts || !aContexts.length) {
    //     return;
    //   }

    //   var oArt = aContexts[0].getObject();

    //   var aLineItems = oPODisplay.getProperty("/lineItems") || [];

    //   var oNewLine = {
    //     itmNo: "",            // set below once we know the position
    //     accAssCat: "",
    //     itemCat: "",
    //     artnumber: oArt.articleNumber,
    //     description: oArt.description,
    //     qty: "",
    //     uom: "EA",
    //     returnFlag: false,
    //     netValue: (oArt.priceVat || "").trim(),
    //     delDate: "",
    //     storageLoc: ""
    //   };

    //   aLineItems.push(oNewLine);

    //   var itemLine = 0;
    //   for (var i = 0; i < aLineItems.length; i++) {
    //     itemLine = itemLine + 10;
    //     aLineItems[i].itmNo = itemLine;
    //   }

    //   oPODisplay.setProperty("/lineItems", aLineItems);
    //   oPODisplay.refresh();

    //   var oView2 = this.getView();
    //   oView2.byId("idBtnCreate") && oView2.byId("idBtnCreate").setVisible(itemLine > 1);

    // },
    /**
 * Fired when the user types an article number directly into a line
 * item. Looks the article up via ArticelListSet and auto-populates
 * description / UOM / net value on that row.
 */
    onArticleNumberChange: function (oEvent) {

      var oThis = this;
      var oInput = oEvent.getSource();
      var sArtNo = (oEvent.getParameter("value") || "").trim();

      var oContext = oInput.getBindingContext("poDisplay");
      if (!oContext) { return; }

      var sPath = oContext.getPath();          // e.g. "/lineItems/0"
      var oPODisplay = this.getView().getModel("poDisplay");

      // Cleared the field - blank out the derived fields too.
      if (!sArtNo) {
        oPODisplay.setProperty(sPath + "/description", "");
        oPODisplay.setProperty(sPath + "/netValue", "");
        oInput.setValueState("None");
        return;
      }

      oInput.setValueState("None");

      this._loadArticleList(sArtNo).then(function () {

        var aResults = (oThis.getView().getModel("artList") &&
          oThis.getView().getModel("artList").getProperty("/results")) || [];

        // Exact match on article number, falling back to the first hit.
        var oMatch = null;

        for (var i = 0; i < aResults.length; i++) {
          if (String(aResults[i].articleNumber).trim() === sArtNo) {
            oMatch = aResults[i];
            break;
          }
        }

        if (!oMatch) {
          oInput.setValueState("Error");
          oInput.setValueStateText("Article " + sArtNo + " not found for this site.");
          oPODisplay.setProperty(sPath + "/description", "");
          oPODisplay.setProperty(sPath + "/netValue", "");
          return;
        }

        oPODisplay.setProperty(sPath + "/artnumber", String(oMatch.articleNumber).trim());
        oPODisplay.setProperty(sPath + "/description", oMatch.description || "");
        oPODisplay.setProperty(sPath + "/netValue", (oMatch.priceVat || "").trim());
        oPODisplay.setProperty(sPath + "/uom", "EA");

        oPODisplay.refresh();

      }, function (sReason) {

        oInput.setValueState("Error");
        oInput.setValueStateText(sReason || "Article " + sArtNo + " not found.");
        oPODisplay.setProperty(sPath + "/description", "");
        oPODisplay.setProperty(sPath + "/netValue", "");

      });

    },
    onDeleteSelectedItems: function () {

      var oView = this.getView();
      var oTable = oView.byId("idTblTransfer");
      var oPODisplay = oView.getModel("poDisplay");
      var sState = oView.getModel("viewModel").getProperty("/screenState");

      // The row objects the user ticked.
      var aSelected = oTable.getSelectedItems().map(function (oListItem) {
        return oListItem.getBindingContext("poDisplay").getObject();
      });

      if (!aSelected.length) {
        sap.m.MessageToast.show("Please select at least one item to delete.");
        return;
      }

      var aLineItems = oPODisplay.getProperty("/lineItems") || [];

      if (sState === "EDIT") {

        // Existing SAP items: remember them, delete when Update Document is clicked.
        // Items added in this session (isNew) don't exist in SAP, so skip them.
        // No renumbering, because numbers must keep matching SAP's PoItem.
        this._aPendingDeletes = this._aPendingDeletes || [];
        aSelected.forEach(function (oRow) {
          if (!oRow.isNew) {
            this._aPendingDeletes.push(oRow.itmNo);
          }
        }, this);

        aLineItems = aLineItems.filter(function (oRow) {
          return aSelected.indexOf(oRow) === -1;
        });

      } else {

        // CREATE mode: nothing in SAP yet, so remove and renumber 10, 20, 30...
        aLineItems = aLineItems.filter(function (oRow) {
          return aSelected.indexOf(oRow) === -1;
        });

        var itemLine = 0;
        aLineItems.forEach(function (oRow) {
          itemLine += 10;
          oRow.itmNo = itemLine;
        });

      }

      oTable.removeSelections(true);
      oPODisplay.setProperty("/lineItems", aLineItems);
      oPODisplay.refresh();
      this._recomputeReturnVisibility();

    },
    onReturnFlagChange: function (oEvent) {

      // The CheckBox two-way binding already updated returnFlag on this
      // row; just recompute the header-level flag that drives Return
      // Reason visibility.
      this._recomputeReturnVisibility();

    },

    _recomputeReturnVisibility: function () {

      var oPODisplay = this.getView().getModel("poDisplay");
      var aLineItems = oPODisplay.getProperty("/lineItems") || [];

      var bAnyReturn = aLineItems.some(function (oItem) {
        return !!oItem.returnFlag;
      });

      oPODisplay.setProperty("/header/hasReturnItems", bAnyReturn);

    },


    onCreateRequisition: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      var oTransferHdr = oCore.getModel("oTransferHdr");
      var oTransferLines = oCore.getModel("oTransferLines");
      var arrLines = oTransferLines.getProperty("/lineItems")

      var destSite = oTransferHdr.getProperty("/destSite")
      var srcSite = oTransferHdr.getProperty("/srcSite")
      var trfReason = oTransferHdr.getProperty("/trfReason")
      var err = false;

      if (destSite && srcSite && trfReason) {

      } else {
        err = true
      }

      for (var i = 0; i < arrLines.length; i++) {

        if (arrLines[i].artnumber && arrLines[i].qty && arrLines[i].uom && arrLines[i].delDate) {

        } else {
          err = true
        }

      }

      switch (err) {
        case true:

          sap.m.MessageBox.alert("Please Complete all fields", {
            title: "Data Validation",
            onClose: function () {



            }
          });


          break;

        default:

          if (!oThis._dlgBusy) {
            oThis._dlgBusy = sap.ui.xmlfragment("invictusbs.ui5.inventory.manage.purchaseorder.fragments.BusyDialog", oThis);
            oThis.getView().addDependent(oThis._dlgBusy);
            jQuery.sap.syncStyleClass("sapUiSizeCompact", oThis.getView(), oThis._dlgBusy);
          };

          oThis._dlgBusy.open()

          oThis._loadModel("requisitionCr").then(function (r) {

            var poNo, reqNo;

            try {
              poNo = r.poNumber;
            } catch (e) {
              // TODO: handle exception
            }

            try {
              reqNo = r.pReqNumber;
            } catch (e) {
              // TODO: handle exception
            }
            oThis._dlgBusy.close()

            var mess;

            if (poNo) {
              mess = "The following douments was create" + "\n" +
                "Requisition Number:" + reqNo + "\n" +
                "PO Number" + poNo;
            } else {
              mess = "The following douments was create" + "\n" +
                "Requisition Number:" + reqNo;
            }

            sap.m.MessageBox.show(mess, {
              title: "STO request submitted",
              onClose: function () {

                var sUrl = SetUrl.setUrl("defHome");
                window.open(sUrl, "_self");

              }
            });


          }, function (r) {
            oThis._dlgBusy.close()

            sap.m.MessageBox.alert(r.result, {
              title: "STO request Failed",
              onClose: function () {

                var sUrl = SetUrl.setUrl("defHome");
                window.open(sUrl, "_self");;

              }
            });


          })


          break;
      };



    },

    onCancelRequisition: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      var sUrl = SetUrl.setUrl("defHome");
      window.open(sUrl, "_self");

    },

    onClearForm: function (oEvent) {

      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      var oTransferHdr = new sap.ui.model.json.JSONModel();
      var oTransferLines = new sap.ui.model.json.JSONModel();

      oTransferLines.setProperty("/lineItems", [])

      oTransferLines.refresh();
      var oTable = oView.byId("idTblTransfer");
      oTable.setModel(oTransferLines);

      oCore.setModel(oTransferHdr, "oTransferHdr");
      oView.setModel(oTransferHdr, "oTransferHdr");
      oCore.setModel(oTransferLines, "oTransferLines");
      oView.setModel(oTransferLines, "oTransferLines");


      oView.byId("idInpSrcSite").setEditable(true)
      oView.byId("idInpDestSite").setEditable(true)
      oView.byId("idBtnAddArt").setVisible(false)


      oView.byId("pgHome").setShowFooter(false);
      oView.byId("idBtnCancel").setVisible(false);

    },

    _chkHdr: function () {

      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      var oTransferHdr = oCore.getModel("oTransferHdr");
      var srcSite = oTransferHdr.getProperty("/srcSite")
      var destSite = oTransferHdr.getProperty("/destSite")
      var trfReason = oTransferHdr.getProperty("/trfReason")

      //      console.log(oTransferHdr)
      //      console.log(srcSite)
      //      console.log(destSite)
      //      console.log(trfReason)

      if (srcSite && destSite && trfReason) {
        oView.byId("idBtnAddArt").setVisible(true)
        oView.byId("pgHome").setShowFooter(true);
        //oView.byId("idBtnCancel").setVisible(true);
      } else {
        oView.byId("idBtnAddArt").setVisible(false)
        oView.byId("pgHome").setShowFooter(false);
        oView.byId("idBtnCancel").setVisible(false);
      }



    },

    _chkStoreInp: function (t, s) {

      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();

      const promise = new Promise(function (resolve, reject) {

        var oTransferHdr = oCore.getModel("oTransferHdr");
        var srcSite = oTransferHdr.getProperty("/srcSite")
        var destSite = oTransferHdr.getProperty("/destSite")

        switch (t) {
          case "s":

            if (s == destSite) {

              oTransferHdr.setProperty("/", "");
              oCore.setModel(oTransferHdr, "oTransferHdr");
              oView.setModel(oTransferHdr, "oTransferHdr");

              //             oView.byId("idInpSrcSite").setEditable(true)
              //             oView.byId("idInpDestSite").setEditable(true)

              reject()

            } else {

            } resolve()

            break;

          case "d":

            if (s == srcSite) {

              oTransferHdr.setProperty("/", "");
              oCore.setModel(oTransferHdr, "oTransferHdr");
              oView.setModel(oTransferHdr, "oTransferHdr");

              //              oView.byId("idInpSrcSite").setEditable(true)
              //              oView.byId("idInpDestSite").setEditable(true)

              reject()

            } else {

            } resolve()

            break;
        }




      });


      return promise;

    },


    _loadModel: function (m, addString) {


      var oThis = this;
      var oView = this.getView();
      var oCore = sap.ui.getCore();


      const promise = new Promise(function (resolve, reject) {

        switch (m) {
          case "init":

            var sUrl = SetUrl.setUrl("store");

            //            console.log(sUrl)

            if (sUrl.lastIndexOf("model", 0) === 0) {
              var Url = sUrl;
            } else {
              var Url = sUrl + "?$filter=site eq '" +
                "" +
                "'&$format=json";


            };

            //              console.log(Url)


            var oStore = new sap.ui.model.json.JSONModel();
            oStore.loadData(Url, "", false)


            oCore.setModel(oStore, "oStore");
            oView.setModel(oStore, "oStore");

            var oTransferHdr = new sap.ui.model.json.JSONModel();
            oCore.setModel(oTransferHdr, "oTransferHdr");
            oView.setModel(oTransferHdr, "oTransferHdr");

            var oTransferLines = new sap.ui.model.json.JSONModel();
            oTransferLines.setProperty("/lineItems", [])
            oCore.setModel(oTransferLines, "oTransferLines");
            oView.setModel(oTransferLines, "oTransferLines");


            resolve()

            break;


          case "requisitionCr":

            var oTransferHdr = oCore.getModel("oTransferHdr");
            var oTransferLines = oCore.getModel("oTransferLines");
            var arrLines = oTransferLines.getProperty("/lineItems")

            //            console.log(oTransferHdr)
            //             console.log(oTransferLines)

            var oEntry = {};

            oEntry.destSite = oTransferHdr.getProperty("/destSite")
            oEntry.srcSite = oTransferHdr.getProperty("/srcSite")
            oEntry.trfReason = oTransferHdr.getProperty("/trfReason")
            oEntry.lineItems = JSON.stringify(arrLines)

            //            console.log(oEntry)

            var sServiceUrl = SetUrl.setUrl("requisitionCr");


            if (sServiceUrl.lastIndexOf("model", 0) === 0) {

              resolve();

            } else {

              $(function () {
                var oRequisition = new sap.ui.model.odata.ODataModel(sServiceUrl, false);

                oRequisition.attachRequestFailed(function () {
                  alert("Server error: " + oEvent.getParameter("message") + " - " + oEvent.getParameter("statusText"));

                });

                oRequisition.setHeaders({
                  "X-Requested-With": "XMLHttpRequest",
                  "Content-Type": "application/atom+xml",
                  "DataServiceVersion": "2.0",
                  "X-CSRF-Token": "Fetch"
                });

                sap.ui.getCore().setModel(oRequisition, "oRequisition");


                oRequisition.create('StockTransferSet', oEntry, null, function (oEntry, response) {


                  if (!oEntry.result) {
                    resolve(oEntry);
                  } else {
                    reject(oEntry);
                  }



                },
                  function () {

                    reject();

                  }, true);

              });

            };






            break;

          default:
            reject();
            break;
        }


      });

      return promise;



    },


  });

});